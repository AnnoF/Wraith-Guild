import { after, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendDirectMessage } from "@/lib/discord";
import { discordDeadline, discordTimestamp } from "@/lib/raidTime";
import { chunkLines, findMissingUsers, isReminderDue, REMINDER_LEAD_MS, userLabel } from "@/lib/signupReminder";

const pause = () => new Promise((r) => setTimeout(r, 250));

// POST : 12 h avant la date limite d'inscription d'un raid, envoie en DM
// (1) la liste des membres sans réponse à tous les Officiers/Admins et
// (2) un rappel avec le lien du raid à chacun de ces membres. Appelé
// toutes les 30 min par .github/workflows/signup-reminders.yml, protégé
// par CRON_SECRET comme /api/cron/sync-roles. `signupReminderSentAt`
// garantit un seul rappel par raid. Les DM partent après la réponse (leur
// envoi dépasse le délai du serveur web) ; leur bilan est dans les journaux.
// Si aucun DM n'a abouti, le raid est libéré pour l'exécution suivante.
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const now = new Date();
  const candidates = await prisma.raid.findMany({
    where: {
      status: "OUVERT",
      signupReminderSentAt: null,
      signupDeadline: { gt: now, lte: new Date(now.getTime() + REMINDER_LEAD_MS) }
    },
    select: { id: true, name: true, date: true, status: true, signupDeadline: true, signupReminderSentAt: true }
  });
  const raids = candidates.filter((r) => isReminderDue(r, now));
  if (raids.length === 0) return NextResponse.json({ raids: 0, remindersSent: 0 });

  const members = await prisma.user.findMany({
    where: { isArchived: false, siteRole: { not: "CANDIDAT" } },
    select: {
      id: true,
      discordId: true,
      discordTag: true,
      displayName: true,
      siteRole: true,
      vacationStart: true,
      vacationEnd: true
    }
  });
  const officers = members.filter((m) => m.siteRole === "OFFICIER" || m.siteRole === "ADMINISTRATEUR");
  const base = process.env.NEXTAUTH_URL || "";

  // Réserve les raids d'abord : si deux exécutions se chevauchent, seule
  // celle dont l'updateMany conditionnel réussit envoie les messages.
  const claimed: typeof raids = [];
  for (const raid of raids) {
    const claim = await prisma.raid.updateMany({
      where: { id: raid.id, signupReminderSentAt: null },
      data: { signupReminderSentAt: now }
    });
    if (claim.count > 0) claimed.push(raid);
  }

  after(async () => {
    for (const raid of claimed) {
      let attempted = 0;
      let delivered = 0;
      let failed = false;
      const send = async (discordId: string, message: string) => {
        attempted++;
        const ok = await sendDirectMessage(discordId, message);
        if (ok) delivered++;
        return ok;
      };

      try {
        const signups = await prisma.raidSignup.findMany({ where: { raidId: raid.id }, select: { userId: true } });
        const missing = findMissingUsers(members, new Set(signups.map((s) => s.userId)), raid.date);
        if (missing.length === 0) continue;

        const dateLabel = discordTimestamp(raid.date);
        const deadlineLabel = discordDeadline(raid.signupDeadline!);
        const url = `${base}/raids/${raid.id}`;

        const header = `📋 **${raid.name}** (${dateLabel}) — inscriptions avant le ${deadlineLabel}.\n${missing.length} membre(s) sans réponse (ni inscrit, ni absent, ni vacances) :`;
        const lines = missing.map((u) => `• ${userLabel(u)}`);
        for (const officer of officers) {
          for (const msg of chunkLines(header, lines)) {
            await send(officer.discordId, msg);
          }
          await pause();
        }

        let remindersSent = 0;
        for (const u of missing) {
          const ok = await send(
            u.discordId,
            `⏰ Rappel : tu n'es pas encore inscrit à **${raid.name}** (${dateLabel}). Inscriptions avant le ${deadlineLabel}. Inscris-toi, ou indique ton absence, ici : ${url}`
          );
          if (ok) remindersSent++;
          await pause();
        }
        console.log(`Rappels du raid ${raid.id} : ${remindersSent}/${missing.length} membre(s) relancé(s)`);
      } catch (err) {
        failed = true;
        console.error(`Erreur pendant les rappels du raid ${raid.id} :`, err);
      }

      // Personne n'a rien reçu : on peut recommencer sans créer de doublon.
      if (delivered === 0 && (failed || attempted > 0)) {
        await prisma.raid.update({ where: { id: raid.id }, data: { signupReminderSentAt: null } });
      }
    }
  });

  return NextResponse.json({ raids: claimed.length }, { status: 202 });
}
