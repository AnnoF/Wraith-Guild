"use client";
import { useState } from "react";
import DateTimeQuarterField from "@/components/DateTimeQuarterField";

// Valeur d'un champ datetime-local (heure locale) pour un instant donné.
function toDatetimeLocal(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Correction de la date/heure d'un raid depuis la composition : début, fin et
// date limite d'inscription (PATCH /api/raids/[id]).
export default function RaidTimesEditor({
  raidId,
  date,
  endTime,
  signupDeadline,
  onSaved
}: {
  raidId: string;
  date: string;
  endTime: string;
  signupDeadline: string | null;
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [deadline, setDeadline] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function openEditor() {
    setStart(toDatetimeLocal(date));
    setEnd(toDatetimeLocal(endTime));
    setDeadline(signupDeadline ? toDatetimeLocal(signupDeadline) : "");
    setError(null);
    setOpen(true);
  }

  async function save() {
    if (!start || !end) {
      setError("Le début et la fin sont obligatoires.");
      return;
    }
    if (new Date(end) <= new Date(start)) {
      setError("La fin doit être après le début.");
      return;
    }
    setSaving(true);
    const res = await fetch(`/api/raids/${raidId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date: new Date(start).toISOString(),
        endTime: new Date(end).toISOString(),
        signupDeadline: deadline ? new Date(deadline).toISOString() : null
      })
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Impossible d'enregistrer les horaires.");
      return;
    }
    setOpen(false);
    onSaved();
  }

  if (!open) {
    return (
      <button
        onClick={openEditor}
        className="font-ui text-xs px-3 py-1.5 border border-bone/30 text-bone/60 hover:text-bone rounded-full focus-ring"
      >
        Modifier la date / l'heure
      </button>
    );
  }

  return (
    <div className="basis-full gilt-frame rounded-xs bg-char p-4 space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <DateTimeQuarterField label="Début" value={start} onChange={setStart} defaultTime="20:30" />
        <DateTimeQuarterField label="Fin" value={end} onChange={setEnd} defaultTime="00:00" />
        <DateTimeQuarterField
          label="Date limite d'inscription"
          value={deadline}
          onChange={setDeadline}
          defaultTime="20:30"
        />
      </div>
      {error && <p className="font-ui text-xs text-garnet">{error}</p>}
      <div className="flex gap-2">
        <button
          onClick={save}
          disabled={saving}
          className="font-display text-xs bg-gold text-void rounded-full px-5 py-2 focus-ring disabled:opacity-50"
        >
          Enregistrer
        </button>
        <button
          onClick={() => setOpen(false)}
          className="font-ui text-xs px-4 py-2 border border-bone/30 text-bone/60 rounded-full focus-ring"
        >
          Annuler
        </button>
      </div>
    </div>
  );
}
