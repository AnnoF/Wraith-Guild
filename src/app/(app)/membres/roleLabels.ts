export const ROLE_LABELS = {
  SOCIAL: "Social",
  APPLY: "Apply",
  MEMBER: "Member",
  OFFICIER: "Officier",
  ADMINISTRATEUR: "Administrateur"
} as const;

export type MemberRole = keyof typeof ROLE_LABELS;
