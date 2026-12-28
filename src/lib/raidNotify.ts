// Alertes Discord sur les raids, via des webhooks de canal, avec un ping
// @everyone : à la création d'un raid et à la publication de sa composition
// par un Officier. N'échouent jamais bruyamment : une panne ne doit pas
// empêcher l'enregistrement.

import { splitForDiscord } from "@/lib/discord";
import { discordFetch } from "@/lib/discordFetch";
import { discordDeadline, discordTimestamp } from "@/lib/raidTime";
import type { RaidSession } from "@/lib/raidSessions";

function raidUrl(id: string) {
  const base = process.env.NEXTAUTH_URL || "";
  return `${base}/raids/${id}`;
}

// Annonce de création de raid dans le salon #inscription-raids. Webhook
// DISCORD_RAID_ANNOUNCE_WEBHOOK_URL, à défaut DISCORD_RAID_WEBHOOK_URL
// (comportement historique, inchangé). L'annonce de composition publiée a
// son propre webhook : DISCORD_COMPOSITION_WEBHOOK_URL (#compositions-raids).
export async function notifyRaidCreated(raid: {
  id: string;
  name: string;
  date: Date | string;
  endTime: Date | string;
  signupDeadline?: Date | string | null;
  notes?: string | null;
  instances?: string[];
  sessions?: RaidSession[];
}) {
  const url = process.env.DISCORD_RAID_ANNOUNCE_WEBHOOK_URL || process.env.DISCORD_RAID_WEBHOOK_URL;
  if (!url) return;

  const lines = [`⚔️ @everyone — **Nouveau raid : ${raid.name}**`];
  if (raid.sessions && raid.sessions.length > 1) {
    lines.push(`📅 En ${raid.sessions.length} soirées :`);
    for (const s of raid.sessions) lines.push(`• ${discordTimestamp(s.start)}`);
  } else {
    lines.push(`📅 ${discordTimestamp(raid.date)}`);
  }
  if (raid.instances?.length) lines.push(`🏰 ${raid.instances.join(" · ")}`);
  if (raid.signupDeadline) lines.push(`⏳ Inscriptions avant le ${discordDeadline(raid.signupDeadline)}`);
  if (raid.notes) lines.push(`📝 ${raid.notes}`);
  lines.push(`Inscrivez-vous et choisissez votre personnage : ${raidUrl(raid.id)}`);

  // Des notes longues dépasseraient la limite de 2000 caractères. Seul le
  // premier morceau peut pinger.
  const parts = splitForDiscord(lines.join("\n"), 1900);
  for (let i = 0; i < parts.length; i++) {
    await postRaidMessage(url, parts[i], i === 0, "webhook création de raid");
  }
}

export async function notifyCompositionPublished(raid: { id: string; name: string; date: Date | string }) {
  // Salon #compositions-raids. Repli sur l'ancien webhook tant que la
  // variable dédiée n'est pas posée, pour ne pas perdre l'annonce.
  const url = process.env.DISCORD_COMPOSITION_WEBHOOK_URL || process.env.DISCORD_RAID_WEBHOOK_URL;
  if (!url) return;

  const content = `📣 @everyone — La composition de **${raid.name}** (${discordTimestamp(raid.date)}) est publiée.\n${raidUrl(raid.id)}`;
  await postRaidMessage(url, content, true, "webhook composition publiée");
}

// Liste blanche explicite : seul @everyone / @here peut être pingé, rien
// d'autre n'est interprété dans le message.
async function postRaidMessage(url: string, content: string, ping: boolean, label: string) {
  await discordFetch(
    url,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, allowed_mentions: { parse: ping ? ["everyone"] : [] } })
    },
    label
  );
}
