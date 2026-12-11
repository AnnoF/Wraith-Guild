import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canConfigureRaids } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { MAIN_ALT_LABELS, MAIN_ALT_STATUSES, canSetMainAltStatus } from "@/lib/mainAlt";

// PATCH : change le statut Main / Main Alt / Alt du personnage d'un membre,
// Officier+. Contrairement au joueur (PATCH /api/characters/[id]), l'Officier
// n'est pas bloqué par le verrouillage de Main/Main Alt, mais la limite d'un
// seul Main et d'un seul Main Alt par joueur reste appliquée.
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; characterId: string }> }
) {
  const { id, characterId } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  if (!canConfigureRaids(session.user.siteRole)) {
    return NextResponse.json({ error: "Droits insuffisants" }, { status: 403 });
  }

  const { mainAltStatus } = await req.json();
  if (!MAIN_ALT_STATUSES.includes(mainAltStatus)) {
    return NextResponse.json({ error: "Statut invalide" }, { status: 400 });
  }

  const characters = await prisma.character.findMany({
    where: { userId: id },
    select: { id: true, mainAltStatus: true }
  });
  if (!characters.some((c) => c.id === characterId)) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const siblingStatuses = characters.filter((c) => c.id !== characterId).map((c) => c.mainAltStatus);
  if (!canSetMainAltStatus(mainAltStatus, siblingStatuses)) {
    const label = MAIN_ALT_LABELS[mainAltStatus as keyof typeof MAIN_ALT_LABELS];
    return NextResponse.json(
      { error: `Ce joueur a déjà un personnage ${label} : passez-le d'abord en Alt` },
      { status: 409 }
    );
  }

  const updated = await prisma.character.update({
    where: { id: characterId },
    data: { mainAltStatus },
    select: { id: true, mainAltStatus: true }
  });
  return NextResponse.json(updated);
}
