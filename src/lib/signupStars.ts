// Système d'étoiles de l'inscription à un raid : pour chaque personnage
// proposé, le joueur indique son envie de jouer de 0 à 5 étoiles. Pur,
// importable côté client comme côté serveur.

export const MAX_STARS = 5;
// 5 étoiles = « je ne joue pas » : le personnage n'est pas proposé.
export const NOT_PLAYING_STARS = 5;

export const STAR_LABELS: Record<number, string> = {
  0: "Je peux être bench",
  1: "Je suis dispo pour combler",
  2: "J'ai un peu envie de jouer",
  3: "J'ai envie de jouer",
  4: "J'ai très envie de jouer",
  5: "Si je ne joue pas, je boude"
};

export type CharacterStars = Record<string, number>;

function toStars(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_STARS ? value : null;
}

// Lit la colonne JSON `characterStars` en ignorant tout ce qui est invalide.
export function parseCharacterStars(raw: unknown): CharacterStars {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const result: CharacterStars = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    const stars = toStars(value);
    if (stars !== null) result[id] = stars;
  }
  return result;
}

// Étoiles d'un joueur pour un raid : la plus haute de ses personnages
// proposés (hors « ne joue pas »). `null` = aucune étoile indiquée
// (inscription antérieure aux étoiles ou faite par un Officier), sauf si
// l'ancienne préférence bench était cochée : équivaut alors à 0 étoile.
export function signupStars(signup: {
  characterStars?: unknown;
  wantsBench?: boolean;
  user: { characters: { id: string }[] };
}): number | null {
  const stars = parseCharacterStars(signup.characterStars);
  const values = signup.user.characters
    .map((c) => stars[c.id])
    .filter((s): s is number => s !== undefined && s !== NOT_PLAYING_STARS);
  if (values.length > 0) return Math.max(...values);
  return signup.wantsBench ? 0 : null;
}

export function starsLabel(stars: number): string {
  return `${stars} ${stars > 1 ? "étoiles" : "étoile"}`;
}
