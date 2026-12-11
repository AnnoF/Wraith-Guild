"use client";
import { CLASS_COLORS, resolvePlacementSpec } from "@/lib/classes";
import { GROUP_SIZE, GRID_COLS, groupRows } from "@/lib/raidGroups";
import ClassSpecIcon from "@/components/ClassSpecIcon";
import ProfessionBadges from "@/components/ProfessionBadges";
import RaidLeadBadge from "@/components/RaidLeadBadge";
import RankBadge from "@/components/RankBadge";
import MainAltBadge from "@/components/MainAltBadge";
import type { CharacterOption, PlacementData, RunData } from "./types";

// Icône de spé d'un personnage placé : s'il a une Off Spec, un clic bascule
// entre sa Main Spec et son Off Spec pour cette soirée (choix de l'Officier).
function PlacedSpecIcon({
  character,
  placementSpec,
  onChange
}: {
  character: CharacterOption;
  placementSpec: string | null;
  onChange: (spec: string) => void;
}) {
  const current = resolvePlacementSpec(character, placementSpec);
  if (!character.offSpec) return <ClassSpecIcon wowClass={character.class} spec={current} />;
  const other = current === character.spec ? character.offSpec : character.spec;
  return (
    <button
      type="button"
      draggable={false}
      onClick={(e) => {
        e.stopPropagation();
        onChange(other);
      }}
      title={`Spé : ${current} — cliquer pour passer en ${other}`}
      className="shrink-0 focus-ring cursor-pointer"
    >
      <ClassSpecIcon wowClass={character.class} spec={current} />
    </button>
  );
}

// Grille de groupes de 5 d'une instance, partagée entre la vue d'un raid et
// la vue de la semaine.
export default function RunGrid({
  run,
  dragOverSlot,
  setDragOverSlot,
  onDrop,
  siteRoleFor,
  onDragStartPlacement,
  onSpecChange,
  onRemove
}: {
  run: RunData;
  dragOverSlot: string | null; // `${runId}:${slot}`
  setDragOverSlot: React.Dispatch<React.SetStateAction<string | null>>;
  onDrop: (e: React.DragEvent, slot: number) => void;
  siteRoleFor: (signupId: string) => string | undefined;
  onDragStartPlacement: (e: React.DragEvent, placement: PlacementData) => void;
  onSpecChange: (placement: PlacementData, spec: string) => void;
  onRemove: (placement: PlacementData) => void;
}) {
  const slotMap = new Map<number, PlacementData>();
  run.placements.forEach((p) => slotMap.set(p.slot, p));
  const numGroups = Math.ceil(run.size / GROUP_SIZE);

  return (
    <div className="space-y-3">
      {groupRows(run.size, numGroups).map((row, rowIdx) => (
        <div key={rowIdx} className={`grid ${GRID_COLS[row.length] ?? "grid-cols-4"} gap-3`}>
          {row.map((groupIndex) => (
            <div key={groupIndex} className="gilt-frame rounded-xs bg-char p-3 min-w-0">
              <p className="font-display text-xs text-bone/60 mb-2">Groupe {groupIndex + 1}</p>
              <div className="space-y-1">
                {Array.from({ length: GROUP_SIZE }, (_, i) => {
                  const slot = groupIndex * GROUP_SIZE + i;
                  const occupant = slotMap.get(slot);
                  const classColor = occupant ? CLASS_COLORS[occupant.character.class] : null;
                  const key = `${run.id}:${slot}`;
                  return (
                    <div
                      key={key}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverSlot(key);
                      }}
                      onDragLeave={() => setDragOverSlot((cur) => (cur === key ? null : cur))}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverSlot(null);
                        onDrop(e, slot);
                      }}
                      style={
                        classColor && dragOverSlot !== key
                          ? { backgroundColor: `${classColor}66`, borderColor: `${classColor}80` }
                          : undefined
                      }
                      className={`min-h-[28px] px-2 py-1 border font-ui text-xs flex items-center justify-between gap-1 ${
                        dragOverSlot === key
                          ? "border-gold bg-gold/10"
                          : occupant
                          ? ""
                          : "border-dashed border-bone/10 text-bone/20"
                      }`}
                    >
                      {occupant ? (
                        <>
                          <span
                            draggable
                            onDragStart={(e) => onDragStartPlacement(e, occupant)}
                            className="flex items-center gap-1.5 text-bone cursor-grab active:cursor-grabbing truncate"
                          >
                            <RankBadge siteRole={siteRoleFor(occupant.signupId)} />
                            <PlacedSpecIcon
                              character={occupant.character}
                              placementSpec={occupant.spec}
                              onChange={(next) => onSpecChange(occupant, next)}
                            />
                            <span className="truncate">{occupant.character.name}</span>
                            {occupant.character.canRaidLead && <RaidLeadBadge />}
                            <ProfessionBadges character={occupant.character} />
                            <MainAltBadge status={occupant.character.mainAltStatus} />
                          </span>
                          <button
                            onClick={() => onRemove(occupant)}
                            className="text-bone/30 hover:text-garnet focus-ring shrink-0"
                            title="Retirer du groupe"
                          >
                            ×
                          </button>
                        </>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export { PlacedSpecIcon };
