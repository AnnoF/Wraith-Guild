import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canConfigureRaids } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { characterLoot, type PlayerLoot } from "@/lib/lootReport";

// GET : fiche d'un membre (Officier+) : ses personnages et, pour chacun, les
// objets reçus d'après les exports RCLootCouncil des raids terminés.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  if (!canConfigureRaids(session.user.siteRole)) {
    return NextResponse.json({ error: "Droits insuffisants" }, { status: 403 });
  }

  const member = await prisma.user.findFirst({
    where: { id, siteRole: { not: "CANDIDAT" } },
    select: {
      id: true,
      discordTag: true,
      displayName: true,
      siteRole: true,
      isArchived: true,
      characters: { orderBy: { createdAt: "asc" }, include: { professions: true } }
    }
  });
  if (!member) return NextResponse.json({ error: "Introuvable" }, { status: 404 });

  const raids = await prisma.raid.findMany({
    where: { lootReport: { not: Prisma.AnyNull } },
    orderBy: { date: "desc" },
    select: { id: true, name: true, date: true, lootReport: true }
  });
  const runs = await prisma.raidRun.findMany({
    where: { lootReport: { not: Prisma.AnyNull } },
    select: {
      title: true,
      lootReport: true,
      phase: { select: { raid: { select: { id: true, name: true, date: true } } } }
    }
  });
  // Un bilan par instance (plusieurs par soirée) + les anciens bilans de soirée.
  const sources = [
    ...raids.map((r) => ({
      id: r.id,
      name: r.name,
      date: r.date.toISOString(),
      lootReport: r.lootReport as unknown as PlayerLoot[]
    })),
    ...runs.map((r) => ({
      id: r.phase.raid.id,
      name: `${r.phase.raid.name} — ${r.title}`,
      date: r.phase.raid.date.toISOString(),
      lootReport: r.lootReport as unknown as PlayerLoot[]
    }))
  ].sort((a, b) => b.date.localeCompare(a.date));

  return NextResponse.json({
    ...member,
    characters: member.characters.map((c) => ({ ...c, loot: characterLoot(c, sources) }))
  });
}

// PATCH : archive ou réactive un membre (départ de guilde), Officier+.
// Archiver une personne archive aussi tous ses personnages actifs (comme
// pour un personnage seul, jamais de suppression dure — l'historique des
// raids passés reste intact). Réactiver la personne ne réactive pas ses
// personnages automatiquement : à faire au cas par cas depuis "Mes
// personnages" une fois revenue.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  if (!canConfigureRaids(session.user.siteRole)) {
    return NextResponse.json({ error: "Droits insuffisants" }, { status: 403 });
  }

  const { isArchived } = await req.json();
  if (typeof isArchived !== "boolean") {
    return NextResponse.json({ error: "Champ invalide" }, { status: 400 });
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) return NextResponse.json({ error: "Introuvable" }, { status: 404 });

  const [user] = await prisma.$transaction([
    prisma.user.update({ where: { id }, data: { isArchived } }),
    ...(isArchived
      ? [prisma.character.updateMany({ where: { userId: id, isActive: true }, data: { isActive: false } })]
      : [])
  ]);

  return NextResponse.json(user);
}
