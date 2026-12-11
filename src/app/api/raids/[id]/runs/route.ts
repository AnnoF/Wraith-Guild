import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canConfigureRaids } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { effectiveRaidStatus } from "@/lib/raidStatus";
import { RAID_INSTANCES, RAID_INSTANCE_SIZES, instancesShareSize } from "@/lib/raidInstances";

// Modification du programme d'une soirée déjà publiée : un Officier ajoute ou
// retire une instance (RaidRun), ou une phase entière, depuis la composition.

type Params = { params: Promise<{ id: string }> };

async function findEditableRaid(id: string) {
  const session = await getServerSession(authOptions);
  if (!session) return { error: NextResponse.json({ error: "Non connecté" }, { status: 401 }) };
  if (!canConfigureRaids(session.user.siteRole)) {
    return { error: NextResponse.json({ error: "Droits insuffisants" }, { status: 403 }) };
  }

  const raid = await prisma.raid.findUnique({
    where: { id },
    include: { phases: { include: { runs: { orderBy: { order: "asc" } } } } }
  });
  if (!raid) return { error: NextResponse.json({ error: "Raid introuvable" }, { status: 404 }) };

  // Le programme d'une soirée passée ou annulée fait partie de l'historique.
  const status = effectiveRaidStatus(raid);
  if (status === "TERMINE" || status === "ANNULE") {
    return {
      error: NextResponse.json(
        { error: "Le programme d'un raid terminé ou annulé ne peut plus être modifié" },
        { status: 409 }
      )
    };
  }
  return { raid };
}

// POST { phaseId, title } : ajoute une instance à une phase. Sans phaseId,
// ajoute une nouvelle phase à la fin de la soirée avec cette instance.
export async function POST(req: Request, { params }: Params) {
  const { id } = await params;
  const { raid, error } = await findEditableRaid(id);
  if (error) return error;

  const { phaseId, title } = await req.json().catch(() => ({}));
  if (!RAID_INSTANCES.includes(title)) {
    return NextResponse.json({ error: "Instance inconnue" }, { status: 400 });
  }
  if (phaseId === undefined) {
    const created = await prisma.raidPhase.create({
      data: {
        raidId: raid.id,
        order: Math.max(-1, ...raid.phases.map((p) => p.order)) + 1,
        runs: { create: { title, size: RAID_INSTANCE_SIZES[title], order: 0 } }
      }
    });
    return NextResponse.json(created, { status: 201 });
  }
  const phase = raid.phases.find((p) => p.id === phaseId);
  if (!phase) return NextResponse.json({ error: "Phase introuvable" }, { status: 404 });
  if (!instancesShareSize([...phase.runs.map((r) => r.title), title])) {
    return NextResponse.json(
      { error: "Les instances d'une même phase doivent toutes avoir la même taille" },
      { status: 400 }
    );
  }

  const run = await prisma.raidRun.create({
    data: {
      phaseId: phase.id,
      title,
      size: RAID_INSTANCE_SIZES[title],
      order: Math.max(-1, ...phase.runs.map((r) => r.order)) + 1
    }
  });
  return NextResponse.json(run, { status: 201 });
}

// DELETE { runId } : retire une instance, et sa phase si elle n'en avait pas
// d'autre (la soirée garde toujours au moins une instance). Ses placements et rôles par boss
// sont supprimés en cascade ; les inscriptions ne changent pas, les joueurs
// concernés retournent simplement dans la liste « À placer ».
export async function DELETE(req: Request, { params }: Params) {
  const { id } = await params;
  const { raid, error } = await findEditableRaid(id);
  if (error) return error;

  const { runId } = await req.json().catch(() => ({}));
  const phase = raid.phases.find((p) => p.runs.some((r) => r.id === runId));
  if (!phase) return NextResponse.json({ error: "Instance introuvable" }, { status: 404 });
  if (phase.runs.length > 1) {
    await prisma.raidRun.delete({ where: { id: runId } });
  } else if (raid.phases.length > 1) {
    await prisma.raidPhase.delete({ where: { id: phase.id } });
  } else {
    return NextResponse.json({ error: "La soirée doit garder au moins un raid" }, { status: 409 });
  }
  return NextResponse.json({ ok: true });
}
