import { dotInfo, STAR_LABELS } from "@/lib/signupStars";
import type { Signup } from "./types";

// Petit rond de disponibilité d'un joueur sur un raid : rouge s'il n'est pas
// disponible (absent, désisté ou non inscrit), vert avec le nombre d'étoiles
// choisies (1 à 5) s'il l'est, orange s'il est à 0 étoile (bench) ou sans étoile.
// Avec `characterId`, ce sont les étoiles de ce personnage précis.
export default function StarDot({
  signup,
  label,
  characterId
}: {
  signup: Signup | undefined;
  label?: string;
  characterId?: string;
}) {
  const playable = signup?.status === "INSCRIT" || signup?.status === "RESERVE";
  const { color: kind, stars } = dotInfo(signup, characterId);
  const color = kind === "red" ? "bg-garnet" : kind === "orange" ? "bg-amber" : "bg-moss";
  const detail =
    playable && kind === "red"
      ? "personnage non proposé"
      : !playable
      ? signup
        ? signup.status === "ABSENT"
          ? "absent"
          : signup.status === "DESISTE"
          ? "désisté"
          : "non disponible"
        : "non inscrit"
      : stars === null
      ? "inscrit, sans étoile"
      : `${stars} ★ — ${STAR_LABELS[stars]}`;
  const text = label ? `${label} : ${detail}` : detail;
  return (
    <span
      role="img"
      title={text}
      aria-label={text}
      className={`inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full px-0.5 font-ui text-[10px] font-semibold leading-none text-void ${color}`}
    >
      {kind !== "red" && stars !== null ? stars : ""}
    </span>
  );
}
