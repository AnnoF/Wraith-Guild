"use client";
import { useEffect, useRef } from "react";
import { sessionLabel, type RaidSession } from "@/lib/raidSessions";
import { parisHint } from "@/lib/raidTime";

// Avertissement avant de s'inscrire à un raid réparti sur plusieurs soirées.
// L'inscription n'est envoyée qu'après « Bien compris » ; Échap ou « Annuler »
// y renoncent.
export default function SplitRaidDialog({
  sessions,
  onConfirm,
  onCancel
}: {
  sessions: RaidSession[];
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onCancel={onCancel}
      aria-labelledby="split-raid-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md bg-transparent text-bone backdrop:bg-void/80"
    >
      <div className="gilt-frame rounded-xs bg-char p-5 space-y-4">
        <p id="split-raid-title" className="font-display text-base text-bone">
          Raid en {sessions.length} soirées
        </p>
        <p className="font-ui text-sm text-bone/70">
          Cet évènement se déroule sur plusieurs jours. En vous inscrivant, vous vous inscrivez pour chacun d'eux :
        </p>
        <ul className="space-y-2">
          {sessions.map((s) => {
            const paris = parisHint(s.start);
            return (
              <li key={s.start} className="font-ui text-sm text-bone border-l-2 border-gold pl-3">
                {sessionLabel(s)}
                {paris && <span className="text-amber"> · début {paris}</span>}
              </li>
            );
          })}
        </ul>
        <div className="flex items-center justify-end gap-4">
          <button
            type="button"
            onClick={onCancel}
            className="font-ui text-xs text-bone/50 hover:text-bone focus-ring underline"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="font-display text-xs bg-gold text-void font-medium rounded-full px-5 py-2.5 focus-ring"
          >
            Bien compris
          </button>
        </div>
      </div>
    </dialog>
  );
}
