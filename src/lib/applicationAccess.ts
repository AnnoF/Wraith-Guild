import type { SiteRole } from "@/generated/prisma/client";

// Matrice de vision des candidatures (pure, importable côté client comme
// serveur). Deux niveaux par statut :
// - la LISTE (/candidatures : la carte apparaît) ;
// - les CONTENUS (/candidatures/[id] : fiche, notes internes, échange).
//
//                      liste                         contenus
// EN_ATTENTE   Apply Social Member Officier    Member Officier
// APPLY        Apply Social Member Officier    Member Officier + Apply (soi-même)
// ACCEPTEE     Member Officier                 Officier
// REFUSEE      Member Officier                 Officier
//
// CANDIDAT (« sans rang ») ne voit rien. ADMINISTRATEUR = Officier.

export type ApplicationStatusValue = "EN_ATTENTE" | "APPLY" | "ACCEPTEE" | "REFUSEE";

function isStaffRole(role?: SiteRole) {
  return role === "OFFICIER" || role === "ADMINISTRATEUR";
}

export function canSeeApplicationInList(role: SiteRole | undefined, status: ApplicationStatusValue) {
  if (!role || role === "CANDIDAT") return false;
  if (status === "EN_ATTENTE" || status === "APPLY") return true;
  return role === "MEMBER" || isStaffRole(role);
}

export function canSeeApplicationContent(
  role: SiteRole | undefined,
  status: ApplicationStatusValue,
  isOwner: boolean
) {
  if (!role || role === "CANDIDAT") return false;
  if (isStaffRole(role)) return true;
  if (status === "EN_ATTENTE") return role === "MEMBER";
  if (status === "APPLY") return role === "MEMBER" || (role === "APPLY" && isOwner);
  return false;
}
