"use client";
import { useState } from "react";
import { WOW_CLASSES, CLASS_LABELS, CLASS_SPECS, type WowClass } from "@/lib/classes";
import { PROFESSIONS, PROFESSION_LABELS, MAX_PROFESSIONS_PER_CHARACTER, type Profession } from "@/lib/professions";
import { type MainAltStatus } from "@/lib/mainAlt";
import MainAltStatusPicker from "@/components/MainAltStatusPicker";

interface ProfessionSelection {
  profession: Profession;
  isMaxed: boolean;
  isSkinner315: boolean;
}

export default function CharacterForm({
  existingStatuses,
  onCreated
}: {
  existingStatuses: MainAltStatus[];
  onCreated: () => void;
}) {
  const [name, setName] = useState("");
  const [secondaryName, setSecondaryName] = useState("");
  const [wowClass, setWowClass] = useState<WowClass | "">("");
  const [spec, setSpec] = useState("");
  const [offSpec, setOffSpec] = useState("");
  const [professions, setProfessions] = useState<ProfessionSelection[]>([]);
  const [canRaidLead, setCanRaidLead] = useState(false);
  const [raidReady, setRaidReady] = useState(false);
  const [mainAltStatus, setMainAltStatus] = useState<MainAltStatus | "">("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const availableSpecs = wowClass ? CLASS_SPECS[wowClass] : [];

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim() || !wowClass || !spec) {
      setError("Merci de remplir tous les champs.");
      return;
    }
    if (!mainAltStatus) {
      setError("Merci de choisir un statut Main, Main Alt ou Alt.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/characters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, secondaryName, wowClass, spec, offSpec: offSpec || null, professions, canRaidLead, raidReady, mainAltStatus })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Une erreur est survenue.");
        return;
      }
      setName("");
      setSecondaryName("");
      setWowClass("");
      setSpec("");
      setOffSpec("");
      setProfessions([]);
      setCanRaidLead(false);
      setRaidReady(false);
      setMainAltStatus("");
      onCreated();
    } catch {
      setError("Impossible de contacter le serveur.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="gilt-frame rounded-xs bg-char p-5 space-y-4">
      <p className="font-display text-sm text-bone">Nouveau personnage</p>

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
            placeholder="Ex. Polecat"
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
            placeholder="Ex. Pal"
          />
        </div>
      </div>

      <div>
        <label className="font-ui text-xs uppercase tracking-wide text-bone/60 block mb-1">
          Classe
        </label>
        <select
          value={wowClass}
          onChange={(e) => {
            setWowClass(e.target.value as WowClass);
            setSpec("");
            setOffSpec("");
          }}
          className="w-full bg-void border border-bone/15 rounded-xs focus-ring px-3 py-2 font-ui text-sm text-bone"
        >
          <option value="" className="bg-void text-bone">
            — Choisir —
          </option>
          {WOW_CLASSES.map((c) => (
            <option key={c} value={c} className="bg-void text-bone">
              {CLASS_LABELS[c]}
            </option>
          ))}
        </select>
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
            disabled={!wowClass}
            className="w-full bg-void border border-bone/15 rounded-xs focus-ring px-3 py-2 font-ui text-sm text-bone disabled:opacity-40"
          >
            <option value="" className="bg-void text-bone">
              — Choisir —
            </option>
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
            disabled={!wowClass}
            className="w-full bg-void border border-bone/15 rounded-xs focus-ring px-3 py-2 font-ui text-sm text-bone disabled:opacity-40"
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

      <div className="flex gap-3">
        <div className="flex-1">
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

        <div className="flex-1 space-y-3">
          <label className="flex items-center gap-2 font-ui text-sm text-bone/80">
            <input
              type="checkbox"
              checked={canRaidLead}
              onChange={(e) => setCanRaidLead(e.target.checked)}
              className="accent-gold"
            />
            Capable de raid lead (RL)
          </label>

          <label className="flex items-center gap-2 font-ui text-sm text-bone/80">
            <input
              type="checkbox"
              checked={raidReady}
              onChange={(e) => setRaidReady(e.target.checked)}
              className="accent-gold"
            />
            Apte à raid
          </label>
          {!raidReady && (
            <p className="font-ui text-xs text-bone/40">
              Non coché : ce personnage ne sera pas proposé aux inscriptions de raid.
            </p>
          )}

          <MainAltStatusPicker
            value={mainAltStatus}
            onChange={setMainAltStatus}
            siblingStatuses={existingStatuses}
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="font-display text-sm bg-gold text-void font-medium rounded-full px-5 py-2.5 disabled:opacity-50 focus-ring"
      >
        {loading ? "Création..." : "Créer le personnage"}
      </button>
    </form>
  );
}
