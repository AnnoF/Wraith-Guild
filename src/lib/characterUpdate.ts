import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Character } from "@/generated/prisma/client";
import { CLASS_SPECS, type WowClass } from "@/lib/classes";
import { PROFESSIONS, MAX_PROFESSIONS_PER_CHARACTER } from "@/lib/professions";
import { MAIN_ALT_LABELS, MAIN_ALT_STATUSES, isMainAltStatusLocked, canSetMainAltStatus, type MainAltStatus } from "@/lib/mainAlt";

// Validation et écriture d'une modification de personnage (serveur
// uniquement). Les droits sont vérifiés par la route appelante. `editor` :
// "owner" = le joueur sur son propre personnage, "officer" = un Officier sur
// celui d'un membre, qui n'est pas bloqué par le verrouillage Main/Main Alt
// (la limite d'un seul Main et d'un seul Main Alt par joueur reste appliquée).
export async function updateCharacter(
  character: Character,
  body: any,
  editor: "owner" | "officer"
) {
  const { id, userId } = character;
  const officer = editor === "officer";
  const data: Record<string, unknown> = {};
  const duplicate = officer
    ? "Ce joueur a déjà un personnage avec ce nom"
    : "Vous avez déjà un personnage avec ce nom";

  if (body.isActive !== undefined) {
    data.isActive = Boolean(body.isActive);
  }

  if (body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (name.length < 2) {
      return NextResponse.json({ error: "Nom de personnage invalide" }, { status: 400 });
    }
    data.name = name;
  }

  if (body.secondaryName !== undefined) {
    const secondaryName = typeof body.secondaryName === "string" ? body.secondaryName.trim() : "";
    data.secondaryName = secondaryName || null;
  }

  if (body.canRaidLead !== undefined) {
    data.canRaidLead = Boolean(body.canRaidLead);
  }

  if (body.raidReady !== undefined) {
    data.raidReady = Boolean(body.raidReady);
  }

  if (body.mainAltStatus !== undefined && body.mainAltStatus !== character.mainAltStatus) {
    if (!officer && isMainAltStatusLocked(character.mainAltStatus as MainAltStatus)) {
      return NextResponse.json(
        { error: "Le statut Main/Main Alt de ce personnage ne peut plus être modifié" },
        { status: 400 }
      );
    }
    if (!MAIN_ALT_STATUSES.includes(body.mainAltStatus)) {
      return NextResponse.json(
        { error: "Merci de choisir un statut Main, Main Alt ou Alt" },
        { status: 400 }
      );
    }
    if (body.mainAltStatus !== "ALT") {
      const siblings = await prisma.character.findMany({
        where: { userId, id: { not: id } },
        select: { mainAltStatus: true }
      });
      const siblingStatuses = siblings.map((s) => s.mainAltStatus);
      if (!canSetMainAltStatus(body.mainAltStatus as MainAltStatus, siblingStatuses)) {
        const label = MAIN_ALT_LABELS[body.mainAltStatus as MainAltStatus];
        return NextResponse.json(
          {
            error: officer
              ? `Ce joueur a déjà un personnage ${label} : passez-le d'abord en Alt`
              : `Vous avez déjà un personnage ${label}`
          },
          { status: 409 }
        );
      }
    }
    data.mainAltStatus = body.mainAltStatus;
  }

  if (body.spec !== undefined) {
    if (!CLASS_SPECS[character.class as WowClass].includes(body.spec)) {
      return NextResponse.json({ error: "Spécialisation invalide pour cette classe" }, { status: 400 });
    }
    data.spec = body.spec;
  }

  if (body.offSpec !== undefined) {
    const nextMain = (data.spec as string | undefined) ?? character.spec;
    if (body.offSpec === null || body.offSpec === "") {
      data.offSpec = null;
    } else if (
      typeof body.offSpec !== "string" ||
      body.offSpec === nextMain ||
      !CLASS_SPECS[character.class as WowClass].includes(body.offSpec)
    ) {
      return NextResponse.json({ error: "Off Spec invalide pour cette classe" }, { status: 400 });
    } else {
      data.offSpec = body.offSpec;
    }
  } else if (data.spec !== undefined && character.offSpec === data.spec) {
    // La nouvelle Main Spec reprend l'Off Spec : on libère l'Off Spec.
    data.offSpec = null;
  }

  if (body.professions !== undefined) {
    const professionsInput = Array.isArray(body.professions) ? body.professions : [];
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
    data.professions = {
      deleteMany: {},
      create: professionsInput.map((p: { profession: string; isMaxed?: boolean }) => ({
        profession: p.profession as (typeof PROFESSIONS)[number],
        isMaxed: Boolean(p.isMaxed)
      }))
    };
  }

  const finalName = (data.name as string | undefined) ?? character.name;
  const finalSecondary =
    data.secondaryName !== undefined ? (data.secondaryName as string | null) : character.secondaryName;
  if (finalSecondary === null && (data.name !== undefined || data.secondaryName !== undefined)) {
    // NULL est toujours distinct en base : on vérifie ce cas à la main
    const dup = await prisma.character.findFirst({
      where: { userId, name: finalName, secondaryName: null, id: { not: id } },
      select: { id: true }
    });
    if (dup) {
      return NextResponse.json(
        { error: duplicate },
        { status: 409 }
      );
    }
  }

  try {
    const updated = await prisma.character.update({
      where: { id },
      data,
      include: { professions: true }
    });
    return NextResponse.json(updated);
  } catch (err: any) {
    if (err.code === "P2002") {
      return NextResponse.json(
        { error: duplicate },
        { status: 409 }
      );
    }
    throw err;
  }
}
