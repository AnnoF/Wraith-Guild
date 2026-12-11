import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canConfigureRaids } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getWowWeekRange } from "@/lib/wowWeek";
import { RAID_DETAIL_INCLUDE, lockedTitlesByCharacter, serializeRaidDetail } from "@/lib/raidDetail";

// GET : tous les raids de la même semaine WoW que celui-ci qui programment au
// moins une de ses instances (vue globale du constructeur de composition).
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  if (!canConfigureRaids(session.user.siteRole)) {
    return NextResponse.json({ error: "Droits insuffisants" }, { status: 403 });
  }

  const current = await prisma.raid.findUnique({
    where: { id },
    include: { phases: { include: { runs: { select: { title: true } } } } }
  });
  if (!current) return NextResponse.json({ error: "Introuvable" }, { status: 404 });

  const titles = Array.from(new Set(current.phases.flatMap((p) => p.runs.map((r) => r.title))));
  const { start, end } = getWowWeekRange(current.date);
  const [raids, locked] = await Promise.all([
    prisma.raid.findMany({
      where: {
        date: { gte: start, lte: end },
        status: { not: "ANNULE" },
        phases: { some: { runs: { some: { title: { in: titles } } } } }
      },
      include: RAID_DETAIL_INCLUDE,
      orderBy: { date: "asc" }
    }),
    lockedTitlesByCharacter(current.date)
  ]);

  return NextResponse.json({ start, end, raids: raids.map((r) => serializeRaidDetail(r, locked)) });
}
