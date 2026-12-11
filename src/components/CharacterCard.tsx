"use client";
import { useState } from "react";
import { CLASS_LABELS, CLASS_SPECS, type WowClass } from "@/lib/classes";
import { PROFESSIONS, PROFESSION_LABELS, MAX_PROFESSIONS_PER_CHARACTER, type Profession } from "@/lib/professions";
import { MAIN_ALT_LABELS, isMainAltStatusLocked, type MainAltStatus } from "@/lib/mainAlt";
import MainAltStatusPicker from "@/components/MainAltStatusPicker";

export interface CharacterData {
  id: string;
  name: string;
  secondaryName: string | null;
  class: WowClass;
  spec: string;
  offSpec?: string | null;
  isActive: boolean;
  canRaidLead: boolean;
  raidReady: boolean;
  mainAltStatus: MainAltStatus;
  professions: { profession: Profession; isMaxed: boolean; isSkinner315: boolean }[];
}

interface ProfessionSelection {
  profession: Profession;
  isMaxed: boolean;
  isSkinner315: boolean;
}

export default function CharacterCard({
  character,
  siblingStatuses,
  onToggleActive,
  onUpdated,
  endpoint = `/api/characters/${character.id}`,
  unlockMainAlt = false
}: {
  character: CharacterData;
  siblingStatuses: MainAltStatus[];
  onToggleActive: (id: string, isActive: boolean) => void;
  onUpdated: () => void;
  // Fiche membre : un Officier écrit via une autre route et peut changer un
  // statut Main/Main Alt verrouillé pour le joueur.
  endpoint?: string;
  unlockMainAlt?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(character.name);
  const [secondaryName, setSecondaryName] = useState(character.secondaryName ?? "");
  const [spec, setSpec] = useState(character.spec);
  const [offSpec, setOffSpec] = useState(character.offSpec ?? "");
  const [canRaidLead, setCanRaidLead] = useState(character.canRaidLead);
  const [raidReady, setRaidReady] = useState(character.raidReady);
  const [mainAltStatus, setMainAltStatus] = useState<MainAltStatus>(character.mainAltStatus);
  const [professions, setProfessions] = useState<ProfessionSelection[]>(
    character.professions.map((p) => ({
      profession: p.profession,
      isMaxed: p.isMaxed,
      isSkinner315: p.isSkinner315
    }))
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const availableSpecs = CLASS_SPECS[character.class];
  const mainAltLocked = !unlockMainAlt && isMainAltStatusLocked(character.mainAltStatus);

  function startEditing() {
    setName(character.name);
    setSecondaryName(character.secondaryName ?? "");
    setSpec(character.spec);
    setOffSpec(character.offSpec ?? "");
    setCanRaidLead(character.canRaidLead);
    setRaidReady(character.raidReady);
    setMainAltStatus(character.mainAltStatus);
    setProfessions(character.professions.map((p) => ({
      profession: p.profession,
      isMaxed: p.isMaxed,
      isSkinner315: p.isSkinner315
    })));
    setError(null);
    setEditing(true);
  }

  function toggleProfession(profession: Profession) {
    setProfessions((prev) => {
      if (prev.some((p) => p.profession === profession)) {
        return prev.filter((p) => p.profession !== profession);
      }
      if (prev.length >= MAX_PROFESSIONS_PER_CHARACTER) return prev;
      return [...prev, { profession, isMaxed: false, isSkinner315: false }];
    });
  }

  function toggleMaxed(profession: Profession) {
    setProfessions((prev) =>
      prev.map((p) =>
        p.profession === profession ? { ...p, isMaxed: !p.isMaxed, isSkinner315: false } : p
      )
    );
  }

  function toggleSkinner315() {
    setProfessions((prev) =>
      prev.map((p) => (p.profession === "SKINNING" ? { ...p, isSkinner315: !p.isSkinner315 } : p))
    );
  }

  async function handleSave() {
    if (!name.trim()) {
      setError("Le nom du personnage est obligatoire.");
      return;
    }
    setSaving(true);
    setError(null);
    const res = await fetch(endpoint, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        secondaryName: secondaryName.trim(),
        spec,
        offSpec: offSpec || null,
        professions,
        canRaidLead,
        raidReady,
        ...(mainAltLocked ? {} : { mainAltStatus })
      })
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Erreur lors de la mise à jour.");
      return;
    }
    setEditing(false);
    onUpdated();
  }

  if (editing) {
    return (
      <div className="gilt-frame rounded-xs bg-char p-4 space-y-3">
        {error && <p className="font-ui text-xs text-garnet">{error}</p>}

        <div className="flex gap-3">
          <div className="flex-1">
            <label className="font-ui text-xs uppercase tracking-wide text-bone/60 block mb-1">
              Nom primaire
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={24}
              className="w-full bg-void border border-bone/15 rounded-xs focus-ring px-3 py-2 font-ui text-sm text-bone"
            />
          </div>
          <div className="flex-1">
            <label className="font-ui text-xs uppercase tracking-wide text-bone/60 block mb-1">
              Nom secondaire
            </label>
            <input
              value={secondaryName}
              onChange={(e) => setSecondaryName(e.target.value)}
              maxLength={24}
              className="w-full bg-void border border-bone/15 rounded-xs focus-ring px-3 py-2 font-ui text-sm text-bone"
            />
          </div>
        </div>

        <div className="flex gap-3">
          <div className="flex-1">
            <label className="font-ui text-xs uppercase tracking-wide text-bone/60 block mb-1">
              Main Spec
            </label>
            <select
              value={spec}
              onChange={(e) => {
                setSpec(e.target.value);
                if (e.target.value === offSpec) setOffSpec("");
              }}
              className="w-full bg-void border border-bone/15 rounded-xs focus-ring px-3 py-2 font-ui text-sm text-bone"
            >
              {availableSpecs.map((s) => (
                <option key={s} value={s} className="bg-void text-bone">
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1">
            <label className="font-ui text-xs uppercase tracking-wide text-bone/60 block mb-1">
              Off Spec
            </label>
            <select
              value={offSpec}
              onChange={(e) => setOffSpec(e.target.value)}
              className="w-full bg-void border border-bone/15 rounded-xs focus-ring px-3 py-2 font-ui text-sm text-bone"
            >
              <option value="" className="bg-void text-bone">
                — Aucune —
              </option>
              {availableSpecs
                .filter((s) => s !== spec)
                .map((s) => (
                  <option key={s} value={s} className="bg-void text-bone">
                    {s}
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div>
          <label className="font-ui text-xs uppercase tracking-wide text-bone/60 block mb-1">
            Métiers ({professions.length}/{MAX_PROFESSIONS_PER_CHARACTER})
          </label>
          <div className="space-y-1">
            {PROFESSIONS.map((p) => {
              const selection = professions.find((x) => x.profession === p);
              const disabled = !selection && professions.length >= MAX_PROFESSIONS_PER_CHARACTER;
              return (
                <div key={p}>
                  <label
                    className={`flex items-center gap-2 font-ui text-sm ${
                      disabled ? "text-bone/30" : "text-bone/80"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={!!selection}
                      disabled={disabled}
                      onChange={() => toggleProfession(p)}
                      className="accent-gold"
                    />
                    {PROFESSION_LABELS[p]}
                  </label>
                  {selection && (
                    <label className="flex items-center gap-1 font-ui text-xs text-bone/50 ml-6 mt-1">
                      <input
                        type="checkbox"
                        checked={selection.isMaxed}
                        onChange={() => toggleMaxed(p)}
                        className="accent-gold"
                      />
                      Maxed
                    </label>
                  )}
                  {p === "SKINNING" && selection?.isMaxed && (
                    <label className="flex items-center gap-1 font-ui text-xs text-bone/50 ml-10 mt-1">
                      <input
                        type="checkbox"
                        checked={selection.isSkinner315}
                        onChange={toggleSkinner315}
                        className="accent-gold"
                      />
                      Skinner 315
                    </label>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <label className="flex items-center gap-2 font-ui text-sm text-bone/80">
            <input
              type="checkbox"
              checked={canRaidLead}
              onChange={(e) => setCanRaidLead(e.target.checked)}
              className="accent-gold"
            />
            Capable de raid lead (RL)
          </label>
          <label className="flex items-center gap-2 font-ui text-sm text-bone/80 mt-2">
            <input
              type="checkbox"
              checked={raidReady}
              onChange={(e) => setRaidReady(e.target.checked)}
              className="accent-gold"
            />
            Apte à raid
          </label>
        </div>

        {mainAltLocked ? (
          <p className="font-ui text-xs text-bone/50">
            Statut : {MAIN_ALT_LABELS[character.mainAltStatus]} (verrouillé, ne peut plus être modifié)
          </p>
        ) : (
          <MainAltStatusPicker
            value={mainAltStatus}
            onChange={setMainAltStatus}
            siblingStatuses={siblingStatuses}
          />
        )}

        <div className="flex gap-3">
          <button
            onClick={handleSave}
            disabled={saving}
            className="font-display text-xs bg-gold text-void font-medium rounded-full px-4 py-2 disabled:opacity-50 focus-ring"
          >
            {saving ? "Enregistrement..." : "Enregistrer"}
          </button>
          <button
            onClick={() => setEditing(false)}
            className="font-ui text-xs text-bone/50 hover:text-bone focus-ring underline"
          >
            Annuler
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`gilt-frame rounded-xs bg-char p-4 flex items-center justify-between ${!character.isActive ? "opacity-50" : ""}`}>
      <div>
        <p className="font-display text-sm text-bone">
          {character.name}
          {character.secondaryName && (
            <span className="text-bone/50"> · {character.secondaryName}</span>
          )}
        </p>
        <p className="font-ui text-xs text-bone/60 mt-0.5">
          {CLASS_LABELS[character.class]} · {character.spec}
          {character.offSpec && ` / ${character.offSpec}`}
          {character.canRaidLead && " · RL"} · {MAIN_ALT_LABELS[character.mainAltStatus]}
          {!character.raidReady && " · Non apte à raid"}
        </p>
        {character.professions.length > 0 && (
          <p className="font-ui text-xs text-bone/40 mt-0.5">
            {character.professions
              .map((p) => `${PROFESSION_LABELS[p.profession]}${p.isSkinner315 ? " (315)" : p.isMaxed ? " (max)" : ""}`)
              .join(" · ")}
          </p>
        )}
      </div>
      <div className="flex items-center gap-3">
        <button
          onClick={startEditing}
          className="font-ui text-xs text-bone/50 hover:text-bone focus-ring underline"
        >
          Éditer
        </button>
        <button
          onClick={() => onToggleActive(character.id, !character.isActive)}
          className="font-ui text-xs text-bone/50 hover:text-bone focus-ring underline"
        >
          {character.isActive ? "Archiver" : "Réactiver"}
        </button>
      </div>
    </div>
  );
}
