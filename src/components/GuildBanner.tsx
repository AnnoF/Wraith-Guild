"use client";
import { useEffect, useRef, useState } from "react";

const STORAGE_KEY = "wraith-guild-banner-closed";

const LINKS = [
  { label: "Guilds Forever", href: "https://guildsforever.com/guilds/wraith" },
  { label: "WoW Forever Progress", href: "https://wowforeverprogress.com/en/g/wraith" },
  { label: "Warcraft Logs", href: "https://forever.warcraftlogs.com/guild/id/833580" }
];

// Banderole fixée en bas de toutes les pages. Tant qu'elle est ouverte, le
// reste de la page est légèrement assombri ; une fois fermée, le choix est
// mémorisé dans le navigateur (localStorage) et elle ne réapparaît plus.
// Elle est masquée au premier rendu (serveur) pour éviter un flash chez
// ceux qui l'ont déjà fermée.
export default function GuildBanner() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    try {
      setOpen(localStorage.getItem(STORAGE_KEY) !== "1");
    } catch {
      setOpen(true);
    }
  }, []);

  // Expose la hauteur de la banderole pour que les autres barres fixes en bas
  // (FloatingActionBar) se placent au-dessus d'elle.
  useEffect(() => {
    const root = document.documentElement;
    const el = ref.current;
    if (!open || !el) {
      root.style.removeProperty("--guild-banner-h");
      return;
    }
    const update = () => root.style.setProperty("--guild-banner-h", `${el.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--guild-banner-h");
    };
  }, [open]);

  function close() {
    setOpen(false);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      /* stockage indisponible : la banderole reviendra à la prochaine visite */
    }
  }

  if (!open) return null;

  return (
    <>
      {/* Assombrit la page sans bloquer les clics */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 bg-black/40" />
      <aside
        ref={ref}
        aria-label="Informations sur la guilde"
        className="fixed inset-x-0 bottom-0 z-50 border-t-2 border-gold bg-gradient-to-b from-[#143036] to-void shadow-[0_-6px_24px_rgba(0,0,0,0.5)]"
      >
        <div className="relative mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 py-2.5 pl-4 pr-12">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo_net.png"
              alt="Logo de la guilde Wraith"
              className="h-10 w-10 shrink-0 rounded-full border border-gold object-cover"
            />
            <p className="font-display text-sm tracking-wider text-bone">
              Wraith - Guilde francophone PVE HL serveur PVP EU
            </p>
          </div>
          <nav aria-label="Liens de la guilde" className="flex flex-wrap gap-2">
            {LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className="focus-ring rounded-full border border-gold/60 px-3 py-0.5 text-sm text-gold transition-colors hover:bg-gold hover:text-void"
              >
                {l.label}
              </a>
            ))}
          </nav>
          <button
            type="button"
            onClick={close}
            aria-label="Fermer la banderole"
            className="focus-ring absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-2xl leading-none text-bone/70 hover:text-gold"
          >
            ×
          </button>
        </div>
      </aside>
    </>
  );
}
