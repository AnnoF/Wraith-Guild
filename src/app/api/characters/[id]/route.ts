import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isMember } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateCharacter } from "@/lib/characterUpdate";

// PATCH : archiver/réactiver un personnage, et/ou éditer son nom, sa
// spécialisation et ses métiers (pas de suppression dure, pour ne pas
// casser l'historique des raids passés — voir schema.prisma). La classe
// reste fixe.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  if (!isMember(session.user.siteRole)) {
    return NextResponse.json({ error: "Droits insuffisants" }, { status: 403 });
  }

  const character = await prisma.character.findUnique({ where: { id } });
  if (!character || character.userId !== session.user.id) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return updateCharacter(character, await req.json(), "owner");
}
