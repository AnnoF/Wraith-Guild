import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canConfigureRaids } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateCharacter } from "@/lib/characterUpdate";

// PATCH : un Officier modifie le personnage d'un membre (mêmes champs que
// PATCH /api/characters/[id], statut Main/Main Alt/Alt compris, même
// verrouillé).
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

  const character = await prisma.character.findUnique({ where: { id: characterId } });
  if (!character || character.userId !== id) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return updateCharacter(character, await req.json(), "officer");
}
