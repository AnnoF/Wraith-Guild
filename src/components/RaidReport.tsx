"use client";
import { useState } from "react";
import { wowheadItemUrl, type PlayerLoot } from "@/lib/lootReport";

export interface RunReportData {
  id: string;
  // Libellé affiché quand la soirée a plusieurs instances (ex. "Phase 1 · Hyjal Summit").
  label: string;
  lootReport: PlayerLoot[] | null;
  warcraftLogsUrl: string | null;
}

interface Props {
  raidId: string;
  runs: RunReportData[];
  canEdit: boolean;
  onSaved: () => void;
}

// Bilan d'un raid terminé : un lien Warcraft Logs et un rapport de butin par
// instance (plusieurs instances peuvent tourner en parallèle le même soir).
// Visible de tous les membres, modifiable par les Officiers.
export default function RaidReport({ raidId, runs, canEdit, onSaved }: Props) {
  const visible = canEdit ? runs : runs.filter((r) => r.lootReport || r.warcraftLogsUrl);
  if (visible.length === 0) return null;

  return (
    <section className="gilt-frame rounded-xs bg-char p-5 space-y-6">
      <h2 className="font-display text-sm text-bone">Bilan du raid</h2>
      {visible.map((run) => (
        <RunReport
          key={run.id}
          raidId={raidId}
          run={run}
          showLabel={runs.length > 1}
          canEdit={canEdit}
          onSaved={onSaved}
        />
      ))}
    </section>
  );
}

function RunReport({
  raidId,
  run,
  showLabel,
  canEdit,
  onSaved
}: {
  raidId: string;
  run: RunReportData;
  showLabel: boolean;
  canEdit: boolean;
  onSaved: () => void;
}) {
  const { lootReport, warcraftLogsUrl } = run;
  const [url, setUrl] = useState(warcraftLogsUrl ?? "");
  const [lootExport, setLootExport] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(body: { lootExport?: string | null; append?: boolean; warcraftLogsUrl?: string }) {
    setError(null);
    setSaving(true);
    const res = await fetch(`/api/raids/${raidId}/report`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, runId: run.id })
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Impossible d'enregistrer le bilan.");
      return;
    }
    if (body.lootExport !== undefined) setLootExport("");
    onSaved();
  }

  const inputClass =
    "w-full bg-void border border-bone/15 rounded-xs focus-ring px-3 py-2 font-ui text-sm text-bone";
  const buttonClass =
    "font-display text-xs bg-gold text-void font-medium rounded-full px-5 py-2.5 focus-ring disabled:opacity-40 disabled:cursor-not-allowed";

  return (
    <div className="space-y-4 [&:not(:first-of-type)]:border-t [&:not(:first-of-type)]:border-bone/10 [&:not(:first-of-type)]:pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {showLabel ? <h3 className="font-display text-xs text-bone/80">{run.label}</h3> : <span />}
        {warcraftLogsUrl && (
          <a
            href={warcraftLogsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-ui text-sm text-amber hover:text-bone focus-ring underline"
          >
            Voir sur Warcraft Logs ↗
          </a>
        )}
      </div>

      {lootReport ? (
        <table className="w-full font-ui text-sm text-left">
          <thead>
            <tr className="text-xs uppercase tracking-wide text-bone/60">
              <th scope="col" className="py-1 pr-4 font-normal">Joueur</th>
              <th scope="col" className="py-1 font-normal">Butin</th>
            </tr>
          </thead>
          <tbody>
            {lootReport.map(({ player, items }) => (
              <tr key={player} className="border-t border-bone/10 align-top">
                <th scope="row" className="py-1.5 pr-4 font-normal text-bone">{player}</th>
                <td className="py-1.5">
                  {items.map((item, i) => (
                    <a
                      key={i}
                      href={wowheadItemUrl(item.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-fit text-gold hover:text-bone focus-ring underline"
                    >
                      {item.name}
                    </a>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="font-ui text-sm text-bone/50">Aucun rapport de butin pour l'instant.</p>
      )}

      {canEdit && (
        <div className="space-y-4 border-t border-bone/10 pt-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save({ warcraftLogsUrl: url });
            }}
            className="flex flex-wrap items-end gap-3"
          >
            <label className="flex-1 min-w-[200px] font-ui text-xs uppercase tracking-wide text-bone/60">
              Lien Warcraft Logs
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.warcraftlogs.com/reports/…"
                className={`${inputClass} mt-1 normal-case tracking-normal`}
              />
            </label>
            <button type="submit" disabled={saving} className={buttonClass}>
              Enregistrer le lien
            </button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              save({ lootExport, append: lootReport !== null });
            }}
            className="space-y-2"
          >
            <label className="block font-ui text-xs uppercase tracking-wide text-bone/60">
              Export RCLootCouncil
              <textarea
                value={lootExport}
                onChange={(e) => setLootExport(e.target.value)}
                rows={4}
                spellCheck={false}
                placeholder="^1^T…^^"
                className={`${inputClass} mt-1 normal-case tracking-normal font-mono`}
              />
            </label>
            <div className="flex flex-wrap items-center gap-4">
              <button type="submit" disabled={saving || !lootExport.trim()} className={buttonClass}>
                {lootReport ? "Ajouter au rapport" : "Importer le rapport"}
              </button>
              {lootReport && (
                <button
                  type="button"
                  disabled={saving || !lootExport.trim()}
                  onClick={() => {
                    if (window.confirm("Remplacer tout le rapport de butin de cette instance ?")) save({ lootExport });
                  }}
                  className="font-display text-xs border border-gold/60 text-gold rounded-full px-5 py-2.5 focus-ring disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Remplacer le rapport
                </button>
              )}
              {lootReport && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    if (window.confirm("Supprimer le rapport de butin de cette instance ?")) save({ lootExport: null });
                  }}
                  className="font-ui text-xs text-bone/50 hover:text-garnet focus-ring underline"
                >
                  Supprimer le rapport
                </button>
              )}
            </div>
          </form>
        </div>
      )}
      {error && <p role="alert" className="font-ui text-xs text-garnet">{error}</p>}
    </div>
  );
}
