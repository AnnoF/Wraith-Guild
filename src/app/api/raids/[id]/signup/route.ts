import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canConfigureRaids, isMember } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { effectiveRaidStatus } from "@/lib/raidStatus";
import { getWowWeekRange } from "@/lib/wowWeek";
import { MAX_STARS, NOT_PLAYING_STARS } from "@/lib/signupStars";

// POST : un Raideur s'inscrit lui-même (disponibilité pour toute la
// soirée), sans choisir de personnage — c'est un Officier qui placera un
// personnage dans une phase précise ensuite (voir PATCH ci-dessous). Le
// joueur indique, pour chaque personnage proposé, son envie de jouer de 0 à
// 5 étoiles (`characters: [{ id, stars }]`, voir lib/signupStars.ts) — une
// simple préférence affichée à l'Officier en composition, qui ne fait
// jamais basculer `status` en RESERVE tout seul : ce passage en réserve
// reste une décision manuelle de l'Officier (bouton "Bench" en
// composition), ou automatique à la fermeture des inscriptions pour ceux
// qui n'ont pas été placés (voir PATCH /api/raids/[id]). Peut aussi se
// signaler absent (status: "ABSENT") pour prévenir sans se désinscrire
// complètement (DESISTE) — reste visible, grisé, en composition,
// contrairement à un désistement.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  if (!isMember(session.user.siteRole)) {
    return NextResponse.json({ error: "Droits insuffisants" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));

  // Un Officier peut inscrire un membre à sa place (oubli), même après la
  // fermeture des inscriptions : tous ses personnages aptes à raid sont
  // proposés, l'Officier choisira lequel placer.
  if (typeof body.userId === "string" && body.userId && body.userId !== session.user.id) {
    if (!canConfigureRaids(session.user.siteRole)) {
      return NextResponse.json({ error: "Droits insuffisants" }, { status: 403 });
    }
    const [target, targetRaid] = await Promise.all([
      prisma.user.findUnique({ where: { id: body.userId } }),
      prisma.raid.findUnique({ where: { id } })
    ]);
    if (!target || !isMember(target.siteRole)) {
      return NextResponse.json({ error: "Membre introuvable" }, { status: 404 });
    }
    if (!targetRaid) return NextResponse.json({ error: "Raid introuvable" }, { status: 404 });
    if (effectiveRaidStatus(targetRaid) === "TERMINE" || targetRaid.status === "ANNULE") {
      return NextResponse.json({ error: "Ce raid n'accepte plus d'inscriptions" }, { status: 409 });
    }
    const targetCharacters = await prisma.character.findMany({
      where: { userId: target.id, isActive: true, raidReady: true },
      select: { id: true }
    });
    if (targetCharacters.length === 0) {
      return NextResponse.json({ error: "Ce membre n'a aucun personnage apte à raid" }, { status: 409 });
    }
    const connect = targetCharacters.map((c) => ({ id: c.id }));
    const added = await prisma.raidSignup.upsert({
      where: { raidId_userId: { raidId: id, userId: target.id } },
      update: { status: "INSCRIT", wantsBench: false, characterStars: {}, characters: { set: connect } },
      create: { raidId: id, userId: target.id, status: "INSCRIT", characters: { connect } }
    });
    return NextResponse.json(added, { status: 201 });
  }

  const comment = typeof body.comment === "string" ? body.comment.trim() || null : null;
  let status: "ABSENT" | "INSCRIT" = body.status === "ABSENT" ? "ABSENT" : "INSCRIT";

  const raid = await prisma.raid.findUnique({ where: { id } });
  if (!raid) return NextResponse.json({ error: "Raid introuvable" }, { status: 404 });
  // Une fois la composition publiée, le joueur ne peut plus se signaler
  // absent lui-même : il prévient un Officier, qui peut changer son statut.
  if (status === "ABSENT" && raid.compositionPublished) {
    return NextResponse.json(
      { error: "La composition est publiée : tu ne peux plus te déclarer absent. Préviens un Officier." },
      { status: 409 }
    );
  }
  // Se signaler absent reste possible même après la fermeture des
  // inscriptions (utile en dernière minute) ; s'inscrire non.
  if (status === "INSCRIT" && effectiveRaidStatus(raid) !== "OUVERT") {
    return NextResponse.json({ error: "Les inscriptions ne sont pas ouvertes pour ce raid" }, { status: 409 });
  }

  // Il faut au moins un personnage actif pour que l'Officier puisse placer
  // le joueur ; se signaler absent reste possible sans personnage.
  // Personnage(s) proposé(s) par le joueur (au moins un pour s'inscrire,
  // chacun lui appartenant, actif et apte à raid). Se signaler absent n'en
  // demande pas.
  let characterIds: string[] = [];
  let characterStars: Record<string, number> = {};
  if (status === "INSCRIT") {
    const activeCharacters = await prisma.character.count({
      where: { userId: session.user.id, isActive: true, raidReady: true }
    });
    if (activeCharacters === 0) {
      return NextResponse.json(
        { error: "Aucun de tes personnages n'est apte à raid : coche « Apte à raid » sur l'un d'eux" },
        { status: 409 }
      );
    }
    // `characters: [{ id, stars }]` ; `characterIds` (sans étoiles) reste
    // accepté et vaut 0 étoile.
    const entries: { id: string; stars: number }[] = Array.isArray(body.characters)
      ? body.characters.filter(
          (c: unknown): c is { id: string; stars: number } =>
            !!c &&
            typeof (c as { id?: unknown }).id === "string" &&
            Number.isInteger((c as { stars?: unknown }).stars) &&
            (c as { stars: number }).stars >= 0 &&
            (c as { stars: number }).stars <= MAX_STARS
        )
      : Array.isArray(body.characterIds)
      ? body.characterIds
          .filter((c: unknown): c is string => typeof c === "string" && !!c)
          .map((cid: string) => ({ id: cid, stars: 0 }))
      : [];
    const requested = Array.from(new Map(entries.map((e) => [e.id, e.stars])));
    if (requested.length === 0) {
      return NextResponse.json({ error: "Choisis au moins un personnage à inscrire" }, { status: 400 });
    }
    const valid = await prisma.character.count({
      where: { id: { in: requested.map(([cid]) => cid) }, userId: session.user.id, isActive: true, raidReady: true }
    });
    if (valid !== requested.length) {
      return NextResponse.json({ error: "Personnage invalide" }, { status: 400 });
    }
    // 5 étoiles = « je ne joue pas » : ce personnage n'est pas proposé, et si
    // plus aucun ne l'est le joueur est simplement absent.
    const playing = requested.filter(([, stars]) => stars !== NOT_PLAYING_STARS);
    if (playing.length === 0) {
      status = "ABSENT";
    } else {
      characterIds = playing.map(([cid]) => cid);
      characterStars = Object.fromEntries(playing);
    }
  }
  if (status === "ABSENT" && raid.compositionPublished) {
    return NextResponse.json(
      { error: "La composition est publiée : tu ne peux plus te déclarer absent. Préviens un Officier." },
      { status: 409 }
    );
  }
  // Préférence bench déduite : tous les personnages proposés à 0 étoile.
  const wantsBench =
    status === "INSCRIT" && characterIds.length > 0 && Object.values(characterStars).every((n) => n === 0);

  const signup = await prisma.raidSignup.upsert({
    where: { raidId_userId: { raidId: id, userId: session.user.id } },
    // En passant en ABSENT on garde les derniers personnages choisis.
    update: {
      status,
      comment,
      wantsBench,
      ...(characterIds.length
        ? { characters: { set: characterIds.map((cid) => ({ id: cid })) }, characterStars }
        : {})
    },
    create: {
      raidId: id,
      userId: session.user.id,
      comment,
      status,
      wantsBench,
      characterStars,
      characters: { connect: characterIds.map((cid) => ({ id: cid })) }
    }
  });
  // Se signaler absent libère les places qu'on occupait éventuellement,
  // dans chaque phase où on avait été placé.
  if (status === "ABSENT") {
    await prisma.raidPlacement.deleteMany({ where: { signupId: signup.id } });
  }
  return NextResponse.json(signup, { status: 201 });
}

// DELETE : se désinscrire (le Raideur lui-même) ou retirer quelqu'un (Officier/Admin)
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Non connecté" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const targetUserId = body.userId || session.user.id;

  const isOwner = targetUserId === session.user.id;
  if (!isMember(session.user.siteRole) || (!isOwner && !canConfigureRaids(session.user.siteRole))) {
    return NextResponse.json({ error: "Droits insuffisants" }, { status: 403 });
  }

  // Une fois la composition publiée, un joueur ne peut plus se désinscrire
  // lui-même (il peut encore se déclarer absent) ; un Officier peut toujours
  // retirer quelqu'un.
  if (isOwner) {
    const raid = await prisma.raid.findUnique({ where: { id }, select: { compositionPublished: true } });
    if (raid?.compositionPublished) {
      return NextResponse.json(
        { error: "La composition est publiée : tu ne peux plus te désinscrire. Préviens un Officier." },
        { status: 409 }
      );
    }
  }

  const signup = await prisma.raidSignup.update({
    where: { raidId_userId: { raidId: id, userId: targetUserId } },
    data: { status: isOwner ? "DESISTE" : "ABSENT" }
  });
  await prisma.raidPlacement.deleteMany({ where: { signupId: signup.id } });
  return NextResponse.json({ ok: true });
}

// PATCH : un Officier/Admin change le statut d'une inscription, et/ou
// place (glisser-déposer) un personnage dans une instance précise d'une
// phase. Déplacer un personnage sur un slot déjà occupé de la même
// instance libère l'ancien occupant de ce slot. Un même joueur ne peut
// être placé que dans une seule instance par phase (celles-ci se
// déroulant en même temps).
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  if (!canConfigureRaids(session.user.siteRole)) {
    return NextResponse.json({ error: "Droits insuffisants" }, { status: 403 });
  }

  const { userId, status, characterId, runId, slot, spec, continueRaid } = await req.json();
  if (!userId) return NextResponse.json({ error: "userId manquant" }, { status: 400 });

  const signup = await prisma.raidSignup.findUnique({
    where: { raidId_userId: { raidId: id, userId } }
  });
  if (!signup) return NextResponse.json({ error: "Inscription introuvable" }, { status: 404 });

  if (status) {
    await prisma.raidSignup.update({ where: { id: signup.id }, data: { status } });
    // Mettre en réserve, se désister ou se déclarer absent retire des
    // grilles de toutes les phases où le joueur était placé.
    if (status !== "INSCRIT") {
      await prisma.raidPlacement.deleteMany({ where: { signupId: signup.id } });
    }
  }

  if (runId && slot === null) {
    await prisma.raidPlacement.deleteMany({ where: { signupId: signup.id, runId } });
  } else if (runId && typeof slot === "number" && characterId) {
    const character = await prisma.character.findUnique({ where: { id: characterId } });
    if (!character || character.userId !== userId || !character.isActive || !character.raidReady) {
      return NextResponse.json(
        { error: "Ce personnage n'appartient pas à ce joueur, est archivé ou n'est pas apte à raid" },
        { status: 400 }
      );
    }

    // Spé retenue : Main Spec ou Off Spec du personnage uniquement.
    if (spec !== undefined && spec !== null && spec !== character.spec && spec !== character.offSpec) {
      return NextResponse.json({ error: "Spécialisation invalide pour ce personnage" }, { status: 400 });
    }

    const run = await prisma.raidRun.findUnique({ where: { id: runId }, include: { phase: true } });
    if (!run || run.phase.raidId !== id) {
      return NextResponse.json({ error: "Instance introuvable" }, { status: 404 });
    }

    // Deux instances d'une même phase se déroulent en même temps : un
    // joueur ne peut être placé que dans une seule d'entre elles.
    const samePhaseConflict = await prisma.raidPlacement.findFirst({
      where: { signupId: signup.id, runId: { not: runId }, run: { phaseId: run.phaseId } }
    });
    if (samePhaseConflict) {
      return NextResponse.json(
        { error: "Ce joueur est déjà placé dans l'autre instance de cette phase (elles se déroulent en même temps)" },
        { status: 409 }
      );
    }

    // Un personnage ne peut pas faire deux fois la même instance (même titre)
    // dans la semaine WoW, y compris sur deux phases d'une même soirée. Seule
    // exception : la reconduction d'un raid non terminé sur une autre soirée,
    // que l'Officier confirme (`continueRaid`), le personnage gardant son ID.
    // Pas de contrôle s'il est déjà à cette place (déplacement dans la grille,
    // changement de spé).
    const current = await prisma.raidPlacement.findUnique({
      where: { signupId_runId: { signupId: signup.id, runId } }
    });
    if (current?.characterId !== characterId) {
      const raid = await prisma.raid.findUnique({ where: { id } });
      if (!raid) return NextResponse.json({ error: "Raid introuvable" }, { status: 404 });
      const { start, end } = getWowWeekRange(raid.date);
      const weekConflicts = await prisma.raidPlacement.findMany({
        where: {
          characterId,
          runId: { not: runId },
          run: { title: run.title, phase: { raid: { date: { gte: start, lte: end }, status: { not: "ANNULE" } } } }
        },
        include: { run: { include: { phase: { include: { raid: true } } } } }
      });
      // Une autre phase de cette soirée bloque toujours.
      const sameRaid = weekConflicts.find((c) => c.run.phase.raidId === id);
      const conflict = sameRaid ?? weekConflicts[0];
      if (conflict && (sameRaid || continueRaid !== true)) {
        const conflictRaid = conflict.run.phase.raid;
        return NextResponse.json(
          {
            error: `Ce personnage est déjà engagé sur ${run.title} cette semaine (${conflictRaid.name}, ${new Date(
              conflictRaid.date
            ).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })})`,
            ...(sameRaid ? {} : { code: "ALREADY_ENGAGED" })
          },
          { status: 409 }
        );
      }
    }

    await prisma.$transaction(async (tx) => {
      const mover = await tx.raidPlacement.findUnique({
        where: { signupId_runId: { signupId: signup.id, runId } }
      });
      const originSlot = mover?.slot ?? null;

      // Celui qui occupait déjà le slot cible récupère l'ancien slot du
      // joueur déplacé (échange), ou est retiré de la grille s'il n'y en avait pas.
      const occupant = await tx.raidPlacement.findUnique({ where: { runId_slot: { runId, slot } } });
      if (occupant && occupant.signupId !== signup.id) {
        if (originSlot !== null) {
          await tx.raidPlacement.update({ where: { id: occupant.id }, data: { slot: originSlot } });
        } else {
          await tx.raidPlacement.delete({ where: { id: occupant.id } });
        }
      }

      // Sans `spec` explicite : on garde le choix actuel si c'est le même
      // personnage, sinon retour à la Main Spec (null).
      const nextSpec =
        spec !== undefined ? (spec === character.spec ? null : spec) : mover?.characterId === characterId ? undefined : null;
      await tx.raidPlacement.upsert({
        where: { signupId_runId: { signupId: signup.id, runId } },
        update: { slot, characterId, ...(nextSpec !== undefined ? { spec: nextSpec } : {}) },
        create: { signupId: signup.id, runId, slot, characterId, spec: nextSpec ?? null }
      });
    });
  }

  const updated = await prisma.raidSignup.findUnique({
    where: { id: signup.id },
    include: { placements: true }
  });
  return NextResponse.json(updated);
}
