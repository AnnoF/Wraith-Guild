import type { WowClass } from "@/lib/classes";
import type { Profession } from "@/lib/professions";
import type { MainAltStatus } from "@/lib/mainAlt";

export interface CharacterOption {
  id: string;
  name: string;
  class: WowClass;
  spec: string;
  offSpec?: string | null;
  professions: { profession: Profession; isMaxed: boolean; isSkinner315: boolean }[];
  canRaidLead: boolean;
  mainAltStatus: MainAltStatus;
  lockedTitles: string[];
  engagements?: { title: string; raidId: string; raidName: string; date: string }[];
}

export interface Signup {
  id: string;
  status: "INSCRIT" | "RESERVE" | "ABSENT" | "DESISTE";
  comment: string | null;
  wantsBench: boolean;
  user: { id: string; discordTag: string; siteRole: string; characters: CharacterOption[] };
}

export interface PlacementData {
  id: string;
  slot: number;
  signupId: string;
  characterId: string;
  spec: string | null;
  character: CharacterOption;
}

export interface BossRoleAssignmentData {
  id: string;
  boss: string;
  role: string;
  characterId: string | null;
  character: CharacterOption | null;
}

export interface RunData {
  id: string;
  title: string;
  size: number;
  order: number;
  placements: PlacementData[];
  bossRoleAssignments: BossRoleAssignmentData[];
}

export interface PhaseData {
  id: string;
  order: number;
  runs: RunData[];
}

export interface RaidDetail {
  id: string;
  name: string;
  status: string;
  date: string;
  notes: string | null;
  signups: Signup[];
  phases: PhaseData[];
}

export interface DragPayload {
  userId: string;
  characterId: string;
}

export function raidDateLabel(raid: { date: string }) {
  return new Date(raid.date).toLocaleString("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  });
}

// Un personnage reste proposé tant qu'au moins une des instances visées ne
// lui est pas déjà prise cette semaine.
export function isAvailableFor(character: CharacterOption, titles: string[]) {
  return titles.length === 0 || titles.some((t) => !character.lockedTitles.includes(t));
}
