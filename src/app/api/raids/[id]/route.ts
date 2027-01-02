import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canConfigureRaids, isMember } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RAID_DETAIL_INCLUDE, engagementsByCharacter, serializeRaidDetail } from "@/lib/raidDetail";
import { notifyCompositionPublished } from "@/lib/raidNotify";

// GET : détail d'un raid — son déroulement (phases -> runs -> placements)
// et ses inscriptions (disponibilité globale de la soirée).
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  if (!isMember(session.user.siteRole)) {
    return NextResponse.json({ error: "Droits insuffisants" }, { status: 403 });
  }

  const raid = await prisma.raid.findUnique({ where: { id }, include: RAID_DETAIL_INCLUDE });
  if (!raid) return NextResponse.json({ error: "Introuvable" }, { status: 404 });

  const detail = serializeRaidDetail(raid, await engagementsByCharacter(raid.date));

  // La composition n'est montrée aux joueurs qu'une fois publiée par un
  // Officier (un raid terminé reste consultable : historique).
  const showComposition =
    canConfigureRaids(session.user.siteRole) || raid.compositionPublished || detail.status === "TERMINE";
  if (showComposition) return NextResponse.json(detail);
  return NextResponse.json({
    ...detail,
    phases: detail.phases.map((phase) => ({
      ...phase,
      runs: phase.runs.map((run) => ({ ...run, placements: [], bossRoleAssignments: [] }))
    }))
  });
}

// PATCH : modifier statut/infos de l'événement (Officier/Admin)
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  if (!canConfigureRaids(session.user.siteRole)) {
    return NextResponse.json({ error: "Droits insuffisants" }, { status: 403 });
  }

  const body = await req.json();

  const existing = await prisma.raid.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Introuvable" }, { status: 404 });

  // Les horaires d'un raid séparé sont liés entre eux (même semaine d'ID) :
  // ne pas en déplacer un bout isolément.
  if (existing.sessions && (body.date || body.endTime)) {
    return NextResponse.json({ error: "Les horaires d'un raid en plusieurs soirées ne sont pas modifiables" }, { status: 400 });
  }

  // La fin doit suivre le début (valeurs envoyées, sinon celles en base).
  if (body.date || body.endTime) {
    const start = new Date(body.date ?? existing.date);
    const end = new Date(body.endTime ?? existing.endTime);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      return NextResponse.json({ error: "La fin doit être après le début" }, { status: 400 });
    }
  }

  const raid = await prisma.raid.update({
    where: { id },
    data: {
      name: body.name ?? undefined,
      date: body.date ? new Date(body.date) : undefined,
      endTime: body.endTime ? new Date(body.endTime) : undefined,
      signupDeadline: body.signupDeadline !== undefined ? (body.signupDeadline ? new Date(body.signupDeadline) : null) : undefined,
      notes: body.notes ?? undefined,
      status: body.status ?? undefined,
      compositionPublished: typeof body.compositionPublished === "boolean" ? body.compositionPublished : undefined
    }
  });

  // Annonce Discord quand un Officier publie la composition (pas de
  // re-notification si elle l'était déjà).
  if (body.compositionPublished === true && !existing.compositionPublished) {
    await notifyCompositionPublished(raid);
  }

  // "Verrouiller" = fermer les inscriptions, au moment où ça passe
  // effectivement à FERME.
  if (body.status === "FERME" && existing.status !== "FERME") {
    // La composition est considérée terminée : tout inscrit encore
    // disponible mais jamais placé dans aucune phase passe
    // automatiquement en réserve (bench), qu'il l'ait souhaité ou non à
    // l'inscription — voir POST /api/raids/[id]/signup pour la
    // préférence `wantsBench`, qui elle ne fait jamais ce basculement
    // toute seule.
    await prisma.raidSignup.updateMany({
      where: { raidId: id, status: "INSCRIT", placements: { none: {} } },
      data: { status: "RESERVE" }
    });
  }

  return NextResponse.json(raid);
}

// DELETE : supprimer définitivement un raid (Officier/Admin) avec ses phases,
// instances, inscriptions, placements et bilans (suppression en cascade).
// Irréversible : pour simplement fermer un raid, l'annuler (PATCH ANNULE).
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  if (!canConfigureRaids(session.user.siteRole)) {
    return NextResponse.json({ error: "Droits insuffisants" }, { status: 403 });
  }

  const existing = await prisma.raid.findUnique({ where: { id }, select: { id: true } });
  if (!existing) return NextResponse.json({ error: "Introuvable" }, { status: 404 });

  await prisma.raid.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
