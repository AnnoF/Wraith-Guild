"use client";
import { useId } from "react";

// Une heure tous les quarts d'heure, de 00:00 à 23:45.
const TIMES = Array.from({ length: 96 }, (_, i) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(i / 4))}:${pad((i % 4) * 15)}`;
});

const inputClass = "bg-void border border-bone/15 rounded-xs focus-ring px-3 py-2 font-ui text-sm text-bone [color-scheme:dark]";

// Date + heure au quart d'heure. `value` a le même format qu'un champ
// datetime-local ("AAAA-MM-JJTHH:MM", heure locale), ou "" si aucune date.
export default function DateTimeQuarterField({
  label,
  value,
  onChange,
  defaultTime,
  min,
  max
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  defaultTime: string; // heure posée dès qu'une date est choisie
  min?: string;
  max?: string;
}) {
  const id = useId();
  const [date = "", time = defaultTime] = value ? value.split("T") : [];

  return (
    <div>
      <label htmlFor={id} className="font-ui text-xs uppercase tracking-wide text-bone/60 block mb-1">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type="date"
          value={date}
          min={min?.split("T")[0]}
          max={max?.split("T")[0]}
          onChange={(e) => onChange(e.target.value ? `${e.target.value}T${time}` : "")}
          className={`${inputClass} flex-1 min-w-0`}
        />
        <select
          aria-label={`${label} : heure`}
          value={time}
          disabled={!date}
          onChange={(e) => onChange(`${date}T${e.target.value}`)}
          className={`${inputClass} disabled:opacity-50`}
        >
          {TIMES.map((t) => (
            <option key={t} value={t}>
              {t.replace(":", "h")}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
