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

// Placement d'un personnage cette semaine : l'instance et la soirée.
export interface Engagement {
  title: string;
  raidId: string;
  raidName: string;
  date: Date;
}

// Pour chaque personnage, ses placements pendant la semaine WoW de `date` :
// son ID de raid est pris sur ces instances.
export async function engagementsByCharacter(date: Date): Promise<Map<string, Engagement[]>> {
  const { start, end } = getWowWeekRange(date);
  const placements = await prisma.raidPlacement.findMany({
    where: { run: { phase: { raid: { date: { gte: start, lte: end }, status: { not: "ANNULE" } } } } },
    select: {
      characterId: true,
      run: { select: { title: true, phase: { select: { raid: { select: { id: true, name: true, date: true } } } } } }
    },
    orderBy: { run: { phase: { raid: { date: "asc" } } } }
  });
  const engagements = new Map<string, Engagement[]>();
  for (const { characterId, run } of placements) {
    const { raid } = run.phase;
    const list = engagements.get(characterId) ?? [];
    list.push({ title: run.title, raidId: raid.id, raidName: raid.name, date: raid.date });
    engagements.set(characterId, list);
  }
  return engagements;
}

async function findRaid(id: string) {
  return prisma.raid.findUnique({ where: { id }, include: RAID_DETAIL_INCLUDE });
}

export function serializeRaidDetail(
  raid: NonNullable<Awaited<ReturnType<typeof findRaid>>>,
  engagements: Map<string, Engagement[]>
) {
  // Ancien bilan unique de la soirée : affiché sur la première instance tant
  // qu'aucune n'a son propre bilan (voir PATCH /api/raids/[id]/report).
  const hasRunReport = raid.phases.some((p) => p.runs.some((r) => r.lootReport !== null || r.warcraftLogsUrl !== null));
  const legacy = !hasRunReport && (raid.lootReport !== null || raid.warcraftLogsUrl !== null);
  return {
    ...raid,
    phases: raid.phases.map((phase, pi) => ({
      ...phase,
      runs: phase.runs.map((run, ri) =>
        legacy && pi === 0 && ri === 0
          ? { ...run, lootReport: raid.lootReport, warcraftLogsUrl: raid.warcraftLogsUrl }
          : run
      )
    })),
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
          characters: offered.map((c) => {
            const own = engagements.get(c.id) ?? [];
            return { ...c, engagements: own, lockedTitles: Array.from(new Set(own.map((e) => e.title))) };
          })
        }
      };
    })
  };
}
