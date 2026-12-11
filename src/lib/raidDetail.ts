// Chargement d'un raid pour le constructeur de composition (vue d'un raid et
// vue de la semaine). Serveur uniquement.
import { prisma } from "./prisma";
import { effectiveRaidStatus } from "./raidStatus";
import { getWowWeekRange } from "./wowWeek";

export const RAID_DETAIL_INCLUDE = {
  phases: {
    orderBy: { order: "asc" },
    include: {
      runs: {
        orderBy: { order: "asc" },
        include: {
          placements: {
            include: { character: { include: { professions: true } } }
          },
          bossRoleAssignments: {
            include: { character: { include: { professions: true } } }
          }
        }
      }
    }
  },
  signups: {
    include: {
      characters: { select: { id: true } },
      user: {
        include: {
          characters: { where: { isActive: true, raidReady: true }, include: { professions: true } }
        }
      }
    },
    orderBy: { createdAt: "asc" }
  },
  createdBy: true
} as const;

// Pour chaque personnage, les instances (titres) sur lesquelles il est déjà
// placé pendant la semaine WoW de `date` : son ID de raid y est pris.
export async function lockedTitlesByCharacter(date: Date): Promise<Map<string, string[]>> {
  const { start, end } = getWowWeekRange(date);
  const placements = await prisma.raidPlacement.findMany({
    where: { run: { phase: { raid: { date: { gte: start, lte: end }, status: { not: "ANNULE" } } } } },
    select: { characterId: true, run: { select: { title: true } } }
  });
  const locked = new Map<string, string[]>();
  for (const p of placements) {
    const titles = locked.get(p.characterId) ?? [];
    if (!titles.includes(p.run.title)) titles.push(p.run.title);
    locked.set(p.characterId, titles);
  }
  return locked;
}

async function findRaid(id: string) {
  return prisma.raid.findUnique({ where: { id }, include: RAID_DETAIL_INCLUDE });
}

export function serializeRaidDetail(
  raid: NonNullable<Awaited<ReturnType<typeof findRaid>>>,
  locked: Map<string, string[]>
) {
  return {
    ...raid,
    status: effectiveRaidStatus(raid),
    signups: raid.signups.map((s) => {
      // Seuls les personnages proposés par le joueur à l'inscription sont
      // montrés aux Officiers. Une inscription antérieure à ce choix (aucun
      // personnage enregistré) garde tous ses personnages aptes à raid.
      const chosenIds = new Set(s.characters.map((x) => x.id));
      if (s.characterId) chosenIds.add(s.characterId);
      const offered = chosenIds.size ? s.user.characters.filter((c) => chosenIds.has(c.id)) : s.user.characters;
      return {
        ...s,
        user: {
          ...s.user,
          discordTag: s.user.displayName || s.user.discordTag,
          characters: offered.map((c) => ({ ...c, lockedTitles: locked.get(c.id) ?? [] }))
        }
      };
    })
  };
}
