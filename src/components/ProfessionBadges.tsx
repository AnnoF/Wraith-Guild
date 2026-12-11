import type { Profession } from "@/lib/professions";

export interface ProfessionBadgesCharacter {
  professions: { profession: Profession; isMaxed: boolean; isSkinner315: boolean }[];
}

// Icônes de métier à côté d'un personnage en composition : étoiles bleues pour
// tout enchanteur (maxé ou non), couteau à dépecer pour un Skinner 315. Le
// rôle (tank/soigneur) est montré via l'icône classe/spé, voir ClassSpecIcon.
export default function ProfessionBadges({ character }: { character: ProfessionBadgesCharacter }) {
  const enchanter = character.professions.some((p) => p.profession === "ENCHANTING");
  const skinner315 = character.professions.some(
    (p) => p.profession === "SKINNING" && p.isSkinner315
  );

  return (
    <>
      {enchanter && (
        <span title="Enchanting" aria-label="Enchanting" className="text-sky-400 shrink-0">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <path d="M6 2l1.2 3.3L10.5 6.5 7.2 7.7 6 11 4.8 7.7 1.5 6.5 4.8 5.3 6 2z" />
            <path d="M17 6l1.6 4.4L23 12l-4.4 1.6L17 18l-1.6-4.4L11 12l4.4-1.6L17 6z" />
          </svg>
        </span>
      )}
      {skinner315 && (
        <span title="Skinner 315" aria-label="Skinner 315" className="text-bone shrink-0">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            {/* Lame courbe, garde, puis manche */}
            <path d="M22 2c-7 0-12 4-13.5 10.5l3 3C17 14 21 9 22 2z" />
            <path d="M6.4 11.6l6 6-1.5 1.5-6-6z" />
            <path d="M6 15.5L8.5 18 5 21.5a1.77 1.77 0 01-2.5-2.5z" />
          </svg>
        </span>
      )}
    </>
  );
}
