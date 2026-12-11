"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CLASS_LABELS, type WowClass } from "@/lib/classes";
import { MAIN_ALT_LABELS, type MainAltStatus } from "@/lib/mainAlt";
import { ROLE_LABELS, type MemberRole } from "./roleLabels";

interface MemberCharacter {
  id: string;
  name: string;
  secondaryName: string | null;
  class: WowClass;
  spec: string;
  offSpec: string | null;
  isActive: boolean;
  canRaidLead: boolean;
  mainAltStatus: MainAltStatus;
}

interface Member {
  id: string;
  discordTag: string;
  displayName: string | null;
  siteRole: MemberRole;
  isArchived: boolean;
  characters: MemberCharacter[];
}

export default function MembresPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  async function load() {
    const res = await fetch("/api/members");
    if (res.ok) {
      setMembers(await res.json());
    } else {
      setError("Accès refusé — cette page est réservée aux Officiers.");
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) return <p className="font-ui text-sm text-bone/50">Chargement...</p>;
  if (error) return <p className="font-ui text-sm text-garnet">{error}</p>;

  const q = search.trim().toLowerCase();
  const filtered = members.filter((m) => {
    if (!q) return true;
    const name = (m.displayName || m.discordTag).toLowerCase();
    return (
      name.includes(q) ||
      m.characters.some(
        (c) => c.name.toLowerCase().includes(q) || (c.secondaryName?.toLowerCase().includes(q) ?? false)
      )
    );
  });

  return (
    <div className="space-y-6">
      <p className="font-display text-lg text-bone">Membres</p>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Rechercher un membre ou un personnage..."
        className="w-full max-w-md bg-void border border-bone/15 rounded-xs focus-ring px-3 py-2 font-ui text-sm text-bone"
      />

      {filtered.length === 0 ? (
        <p className="font-ui text-sm text-bone/50">Aucun résultat.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((m) => (
            <Link
              key={m.id}
              href={`/membres/${m.id}`}
              className={`block gilt-frame rounded-xs bg-char p-4 hover:bg-bone/5 focus-ring ${
                m.isArchived ? "opacity-50" : ""
              }`}
            >
              <p className="font-display text-sm text-bone">{m.displayName || m.discordTag}</p>
              <p className="font-ui text-xs text-bone/50 mb-2">
                {ROLE_LABELS[m.siteRole]}
                {m.isArchived && " · Parti(e)"}
              </p>

              {m.characters.length === 0 ? (
                <p className="font-ui text-xs text-bone/30">Aucun personnage</p>
              ) : (
                <ul className="space-y-1.5">
                  {m.characters.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-2">
                      <span className={`font-ui text-xs ${c.isActive ? "text-bone/70" : "text-bone/25"}`}>
                        {c.name}
                        {c.secondaryName && ` ${c.secondaryName}`} — {CLASS_LABELS[c.class]}
                        {!c.isActive && " · archivé"}
                      </span>
                      <span className="font-ui text-xs text-gold shrink-0">{MAIN_ALT_LABELS[c.mainAltStatus]}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
