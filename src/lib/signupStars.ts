// Système d'étoiles de l'inscription à un raid : pour chaque personnage
// proposé, le joueur indique son envie de jouer de 0 à 5 étoiles. Pur,
// importable côté client comme côté serveur.

export const MAX_STARS = 5;

export const STAR_LABELS: Record<number, string> = {
  0: "Je peux être bench",
  1: "Je suis dispo pour combler",
  2: "J'ai un peu envie de jouer",
  3: "J'ai envie de jouer",
  4: "J'ai très envie de jouer",
  5: "Si je ne raid pas, je boude"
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
// proposés (de 0 à 5). `null` = aucune étoile indiquée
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
    .filter((s): s is number => s !== undefined);
  if (values.length > 0) return Math.max(...values);
  return signup.wantsBench ? 0 : null;
}

export function starsLabel(stars: number): string {
  return `${stars} ${stars > 1 ? "étoiles" : "étoile"}`;
}

export type DotColor = "red" | "orange" | "green";

type DotSignup = {
  status: string;
  characterStars?: unknown;
  wantsBench?: boolean;
  user: { characters: { id: string }[] };
};

// Couleur du point de disponibilité d'un joueur sur un raid : rouge s'il n'est
// pas disponible, orange à 0 étoile ou sans étoile, vert sinon. Avec un
// `characterId`, on regarde les étoiles de CE personnage (rouge s'il n'est pas
// proposé sur ce raid).
export function dotInfo(
  signup: DotSignup | undefined,
  characterId?: string
): { color: DotColor; stars: number | null } {
  if (!signup || (signup.status !== "INSCRIT" && signup.status !== "RESERVE")) {
    return { color: "red", stars: null };
  }
  let stars: number | null;
  if (characterId) {
    if (!signup.user.characters.some((c) => c.id === characterId)) return { color: "red", stars: null };
    const value = parseCharacterStars(signup.characterStars)[characterId];
    stars = value !== undefined ? value : signup.wantsBench ? 0 : null;
  } else {
    stars = signupStars(signup);
  }
  return { color: stars === null || stars === 0 ? "orange" : "green", stars };
}

// Tri « les moins disponibles d'abord » : le plus de rouge, puis le plus
// d'orange, puis le plus de vert. Renvoie un nombre négatif si `a` passe avant.
export function compareAvailability(a: DotColor[], b: DotColor[]): number {
  const count = (list: DotColor[], color: DotColor) => list.filter((c) => c === color).length;
  for (const color of ["red", "orange", "green"] as const) {
    const diff = count(b, color) - count(a, color);
    if (diff !== 0) return diff;
  }
  return 0;
}
