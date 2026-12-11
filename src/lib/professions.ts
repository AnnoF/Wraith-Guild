export const PROFESSIONS = [
  "HERBALISM",
  "MINING",
  "SKINNING",
  "ALCHEMY",
  "BLACKSMITHING",
  "ENCHANTING",
  "ENGINEERING",
  "LEATHERWORKING",
  "TAILORING"
] as const;

export type Profession = (typeof PROFESSIONS)[number];

export const PROFESSION_LABELS: Record<Profession, string> = {
  HERBALISM: "Herbalism",
  MINING: "Mining",
  SKINNING: "Skinning",
  ALCHEMY: "Alchemy",
  BLACKSMITHING: "Blacksmithing",
  ENCHANTING: "Enchanting",
  ENGINEERING: "Engineering",
  LEATHERWORKING: "Leatherworking",
  TAILORING: "Tailoring"
};

export const MAX_PROFESSIONS_PER_CHARACTER = 2;

export interface ProfessionInput {
  profession: Profession;
  isMaxed?: boolean;
  isSkinner315?: boolean;
}

// Champs enregistrés pour un métier : "Skinner 315" n'a de sens que pour un
// Skinning coché "Maxed".
export function toProfessionData(p: ProfessionInput) {
  const isMaxed = Boolean(p.isMaxed);
  return {
    profession: p.profession,
    isMaxed,
    isSkinner315: p.profession === "SKINNING" && isMaxed && Boolean(p.isSkinner315)
  };
}
