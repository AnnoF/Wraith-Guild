import type { Raid } from "@/generated/prisma/client";

// Une fois la date limite d'inscription dépassée, un raid encore marqué
// OUVERT en base est traité comme FERME sans qu'un Officier ait besoin de
// cliquer sur "Fermer les inscriptions". De même, une fois la soirée
// terminée (endTime dépassé), il est traité comme TERMINE (sauf s'il a
// été ANNULE) sans qu'un Officier ait besoin de cliquer sur "Marquer
// comme terminé" — ça reste un statut calculé à l'affichage, pas écrit en
// base.
export function effectiveRaidStatus(raid: Pick<Raid, "status" | "signupDeadline" | "endTime">): Raid["status"] {
  if (raid.status === "ANNULE") return "ANNULE";
  if (new Date() > raid.endTime) return "TERMINE";
  if (raid.status === "OUVERT" && raid.signupDeadline && new Date() > raid.signupDeadline) {
    return "FERME";
  }
  return raid.status;
}

// Filtres Prisma des listes "à venir" / "passés" : un raid marqué TERMINE
// à la main par un Officier est passé, même si l'heure de fin prévue n'est
// pas encore atteinte.
export function upcomingRaidsWhere(now = new Date()) {
  return { endTime: { gte: now }, status: { not: "TERMINE" as const } };
}

export function pastRaidsWhere(now = new Date()) {
  return { OR: [{ endTime: { lt: now } }, { status: "TERMINE" as const }] };
}
