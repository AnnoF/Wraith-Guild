import { signupStars, STAR_LABELS } from "@/lib/signupStars";
import type { Signup } from "./types";

// Petit rond de disponibilité d'un joueur sur un raid : rouge s'il n'est pas
// disponible (absent, désisté ou non inscrit), vert avec le nombre d'étoiles
// choisies (1 à 4) s'il l'est, orange s'il est à 0 étoile (bench) ou sans étoile.
export default function StarDot({ signup, label }: { signup: Signup | undefined; label?: string }) {
  const playable = signup?.status === "INSCRIT" || signup?.status === "RESERVE";
  const stars = signup && playable ? signupStars(signup) : null;
  const color = !playable ? "bg-garnet" : stars === null || stars === 0 ? "bg-amber" : "bg-moss";
  const detail = !playable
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
      {playable && stars !== null ? stars : ""}
    </span>
  );
}
