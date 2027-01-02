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
  // { [characterId]: étoiles }, voir lib/signupStars.ts
  characterStars?: Record<string, number> | null;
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
  endTime: string;
  signupDeadline: string | null;
  // Non nul pour un raid en plusieurs soirées (horaires non modifiables ici).
  sessions?: unknown;
  notes: string | null;
  compositionPublished: boolean;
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

// Reconductions déjà confirmées (soirée visée + message, qui nomme l'instance
// et la soirée d'origine) : on ne redemande pas pour chaque joueur du raid.
// Oublié au rechargement de la page.
const confirmedContinuations = new Set<string>();

// PATCH d'une inscription. Un personnage déjà engagé sur une autre soirée de la
// semaine n'est placé qu'après confirmation : c'est la reconduction d'un raid
// non terminé.
export async function patchSignup(raidId: string, data: Record<string, unknown>): Promise<Response> {
  const send = (body: Record<string, unknown>) =>
    fetch(`/api/raids/${raidId}/signup`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
  const res = await send(data);
  if (res.status !== 409) return res;
  const { code, error } = await res.clone().json().catch(() => ({}));
  if (code !== "ALREADY_ENGAGED") return res;
  const key = `${raidId}|${error}`;
  if (!confirmedContinuations.has(key)) {
    const question = `${error}.\n\nLe placer quand même pour poursuivre ce raid avec la même ID ? Les autres personnages venant de cette soirée seront placés sans redemander.`;
    if (!window.confirm(question)) return res;
    confirmedContinuations.add(key);
  }
  return send({ ...data, continueRaid: true });
}

// Un personnage reste proposé tant qu'au moins une des instances visées ne
// lui est pas déjà prise cette semaine.
export function isAvailableFor(character: CharacterOption, titles: string[]) {
  return titles.length === 0 || titles.some((t) => !character.lockedTitles.includes(t));
}
