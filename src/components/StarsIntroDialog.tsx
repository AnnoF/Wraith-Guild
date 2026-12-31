"use client";
import { useEffect, useRef, useState } from "react";
import { STAR_LABELS } from "@/lib/signupStars";

// Pop-up d'explication des étoiles d'inscription, montré une seule fois à
// chaque joueur (User.seenStarsIntro, posé par PATCH /api/me).
export default function StarsIntroDialog() {
  const [open, setOpen] = useState(true);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    button.current?.focus();
  }, []);

  async function close() {
    setOpen(false);
    // Best-effort : en cas d'échec, le pop-up reviendra à la prochaine visite.
    await fetch("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seenStarsIntro: true })
    }).catch(() => {});
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stars-intro-title"
        className="gilt-frame rounded-xs bg-char w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto"
      >
        <p className="font-display text-xs tracking-widest text-gold mb-1">NOUVEAUTÉ</p>
        <h2 id="stars-intro-title" className="font-display text-2xl text-gold mb-3">
          Les inscriptions aux raids changent
        </h2>
        <p className="font-ui text-sm text-bone mb-4">
          Fini « Je veux raid » / « Je peux être bench ». Pour chaque personnage que tu proposes, tu indiques maintenant
          ton <span className="text-gold">envie de jouer</span> avec des étoiles.
        </p>
        <ul className="bg-void border border-bone/10 px-4 py-2.5 mb-4 space-y-1">
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <li key={n} className="flex items-center gap-3 font-ui text-sm text-bone">
              <span aria-hidden="true" className="text-gold tracking-widest w-24 shrink-0">
                {"★".repeat(n)}
                {"☆".repeat(5 - n)}
              </span>
              <span>
                <span className="font-medium">{n}</span> — {STAR_LABELS[n]}
              </span>
            </li>
          ))}
        </ul>
        <ul className="list-disc pl-5 font-ui text-sm text-bone space-y-1.5 mb-5">
          <li>
            Par défaut, seul ton <span className="font-medium">main</span> est coché, à 0 étoile. Tes alts sont
            décochés : coche-les pour les proposer.
          </li>
          <li>Chaque personnage coché démarre à 0 étoile : à toi de régler le nombre d'étoiles.</li>
          <li>Les Officiers voient ton nombre d'étoiles dans la composition pour t'attribuer une place.</li>
        </ul>
        <div className="flex justify-end">
          <button
            ref={button}
            type="button"
            onClick={close}
            className="font-display text-xs bg-gold hover:bg-amber transition-colors text-void rounded-full px-6 py-2.5 focus-ring"
          >
            J'AI COMPRIS
          </button>
        </div>
      </div>
    </div>
  );
}
