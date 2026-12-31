"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

// "1" = réduite. La clé garde son nom d'origine : les visiteurs qui l'avaient
// "fermée" avant que la banderole devienne réductible la retrouvent réduite.
const STORAGE_KEY = "wraith-guild-banner-closed";

const LINKS = [
  { label: "Guilds Forever", href: "https://guildsforever.com/guilds/wraith" },
  { label: "WoW Forever Progress", href: "https://wowforeverprogress.com/en/g/wraith" },
  { label: "Warcraft Logs", href: "https://forever.warcraftlogs.com/guild/id/833580" }
];

// Banderole fixée en bas de toutes les pages. Dépliée, le reste de la page est
// légèrement assombri ; réduite, elle devient une fine barre qu'on peut
// redéplier. Le choix est mémorisé dans le navigateur (localStorage).
// Rien n'est rendu côté serveur pour éviter un flash chez ceux qui l'ont réduite.
export default function GuildBanner() {
  // Visible uniquement sur le tableau de bord ; ailleurs seul le texte
  // masqué (pour les robots) est rendu.
  const onDashboard = usePathname() === "/dashboard";
  const [ready, setReady] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(STORAGE_KEY) === "1");
    } catch {
      /* stockage indisponible : dépliée par défaut */
    }
    setReady(true);
  }, []);

  // Expose la hauteur de la banderole pour que les autres barres fixes en bas
  // (FloatingActionBar) se placent au-dessus d'elle.
  useEffect(() => {
    const root = document.documentElement;
    const el = ref.current;
    if (!ready || !onDashboard || !el) return;
    const update = () => root.style.setProperty("--guild-banner-h", `${el.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--guild-banner-h");
    };
  }, [ready, onDashboard]);

  function toggle(next: boolean) {
    setCollapsed(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
    } catch {
      /* ignoré : le choix ne sera pas mémorisé */
    }
  }

  // Avant l'hydratation (donc dans le HTML servi aux robots et aux IA qui
  // n'exécutent pas le JavaScript) : le texte et les liens sont présents mais
  // masqués visuellement, pour ne pas créer de flash chez ceux qui l'ont réduite.
  if (!ready || !onDashboard) {
    return (
      <aside aria-label="Informations sur la guilde" className="sr-only">
        <p>Wraith - Guilde francophone PvE HL serveur PVP EU</p>
        <nav aria-label="Liens de la guilde">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href}>
              {l.label}
            </a>
          ))}
        </nav>
      </aside>
    );
  }

  return (
    <>
      {/* Assombrit la page sans bloquer les clics, uniquement si dépliée */}
      {!collapsed && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 bg-black/40" />
      )}
      <aside
        ref={ref}
        aria-label="Informations sur la guilde"
        className="fixed inset-x-0 bottom-0 z-50 border-t-2 border-gold bg-gradient-to-b from-[#143036] to-void shadow-[0_-6px_24px_rgba(0,0,0,0.5)]"
      >
        {collapsed ? (
          <button
            type="button"
            onClick={() => toggle(false)}
            aria-expanded={false}
            aria-label="Déplier la banderole de la guilde"
            className="focus-ring relative flex w-full items-center justify-center gap-3 px-6 py-1.5"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo_net.png" alt="" className="h-5 w-5 rounded-full object-cover" />
            <span className="font-display text-xs tracking-wider text-bone">
              Wraith - Guilde francophone PvE HL
            </span>
            <span aria-hidden="true" className="absolute right-4 text-sm text-bone/60">▲</span>
          </button>
        ) : (
          <div className="relative mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 py-2.5 pl-4 pr-12">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo_net.png"
                alt="Logo de la guilde Wraith"
                className="h-10 w-10 shrink-0 rounded-full border border-gold object-cover"
              />
              <p className="font-display text-sm tracking-wider text-bone">
                Wraith - Guilde francophone PvE HL serveur PVP EU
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
              onClick={() => toggle(true)}
              aria-expanded={true}
              aria-label="Réduire la banderole"
              className="focus-ring absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-lg leading-none text-bone/70 hover:text-gold"
            >
              ▼
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
