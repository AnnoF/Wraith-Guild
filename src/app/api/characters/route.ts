import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isMember } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { WOW_CLASSES, CLASS_SPECS } from "@/lib/classes";
import { PROFESSIONS, MAX_PROFESSIONS_PER_CHARACTER } from "@/lib/professions";
import { MAIN_ALT_STATUSES, canSetMainAltStatus, type MainAltStatus } from "@/lib/mainAlt";

// GET : liste des personnages de l'utilisateur connecté
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  if (!isMember(session.user.siteRole)) {
    return NextResponse.json({ error: "Droits insuffisants" }, { status: 403 });
  }

  const characters = await prisma.character.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "asc" },
    include: { professions: true }
  });
  return NextResponse.json(characters);
}

// POST : création d'un personnage
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  if (!isMember(session.user.siteRole)) {
    return NextResponse.json({ error: "Droits insuffisants" }, { status: 403 });
  }

  const body = await req.json();
  const { name, secondaryName, wowClass, spec, professions, canRaidLead, raidReady, mainAltStatus } = body;

  if (!name || typeof name !== "string" || name.trim().length < 2) {
    return NextResponse.json({ error: "Nom de personnage invalide" }, { status: 400 });
  }
  if (secondaryName !== undefined && typeof secondaryName !== "string") {
    return NextResponse.json({ error: "Nom secondaire invalide" }, { status: 400 });
  }
  if (!WOW_CLASSES.includes(wowClass)) {
    return NextResponse.json({ error: "Classe invalide" }, { status: 400 });
  }
  if (!CLASS_SPECS[wowClass as keyof typeof CLASS_SPECS].includes(spec)) {
    return NextResponse.json({ error: "Spécialisation invalide pour cette classe" }, { status: 400 });
  }
  const cleanOffSpec = typeof body.offSpec === "string" && body.offSpec ? body.offSpec : null;
  if (
    cleanOffSpec !== null &&
    (cleanOffSpec === spec || !CLASS_SPECS[wowClass as keyof typeof CLASS_SPECS].includes(cleanOffSpec))
  ) {
    return NextResponse.json({ error: "Off Spec invalide pour cette classe" }, { status: 400 });
  }
  if (!MAIN_ALT_STATUSES.includes(mainAltStatus)) {
    return NextResponse.json(
      { error: "Merci de choisir un statut Main, Main Alt ou Alt" },
      { status: 400 }
    );
  }
  if (mainAltStatus !== "ALT") {
    const siblings = await prisma.character.findMany({
      where: { userId: session.user.id },
      select: { mainAltStatus: true }
    });
    const siblingStatuses = siblings.map((s) => s.mainAltStatus);
    if (!canSetMainAltStatus(mainAltStatus as MainAltStatus, siblingStatuses)) {
      return NextResponse.json(
        {
          error:
            mainAltStatus === "MAIN"
              ? "Vous avez déjà un personnage Main"
              : "Vous avez déjà un personnage Main Alt"
        },
        { status: 409 }
      );
    }
  }

  const professionsInput = Array.isArray(professions) ? professions : [];
  if (professionsInput.length > MAX_PROFESSIONS_PER_CHARACTER) {
    return NextResponse.json(
      { error: `Maximum ${MAX_PROFESSIONS_PER_CHARACTER} métiers par personnage` },
      { status: 400 }
    );
  }
  const professionNames = new Set<string>();
  for (const p of professionsInput) {
    if (!PROFESSIONS.includes(p?.profession)) {
      return NextResponse.json({ error: "Métier invalide" }, { status: 400 });
    }
    professionNames.add(p.profession);
  }
  if (professionNames.size !== professionsInput.length) {
    return NextResponse.json({ error: "Métier en double" }, { status: 400 });
  }

  const cleanName = name.trim();
  const cleanSecondary = secondaryName && secondaryName.trim() ? secondaryName.trim() : null;
  if (cleanSecondary === null) {
    // NULL est toujours distinct en base : on vérifie ce cas à la main
    const dup = await prisma.character.findFirst({
      where: { userId: session.user.id, name: cleanName, secondaryName: null },
      select: { id: true }
    });
    if (dup) {
      return NextResponse.json(
        { error: "Vous avez déjà un personnage avec ce nom" },
        { status: 409 }
      );
    }
  }

  try {
    const character = await prisma.character.create({
      data: {
        name: cleanName,
        secondaryName: cleanSecondary,
        class: wowClass,
        spec,
        offSpec: cleanOffSpec,
        canRaidLead: Boolean(canRaidLead),
        raidReady: Boolean(raidReady),
        mainAltStatus: mainAltStatus as MainAltStatus,
        userId: session.user.id,
        professions: {
          create: professionsInput.map((p: { profession: string; isMaxed?: boolean }) => ({
            profession: p.profession as (typeof PROFESSIONS)[number],
            isMaxed: Boolean(p.isMaxed)
          }))
        }
      },
      include: { professions: true }
    });
    return NextResponse.json(character, { status: 201 });
  } catch (err: any) {
    if (err.code === "P2002") {
      return NextResponse.json(
        { error: "Vous avez déjà un personnage avec ce nom" },
        { status: 409 }
      );
    }
    throw err;
  }
}
