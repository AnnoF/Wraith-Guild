"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import CharacterCard, { type CharacterData } from "@/components/CharacterCard";
import { wowheadItemUrl, type RaidLoot } from "@/lib/lootReport";
import { ROLE_LABELS, type MemberRole } from "../roleLabels";

interface Member {
  id: string;
  discordTag: string;
  displayName: string | null;
  siteRole: MemberRole;
  isArchived: boolean;
  characters: (CharacterData & { loot: RaidLoot[] })[];
}

export default function MembrePage() {
  const { id } = useParams<{ id: string }>();
  const [member, setMember] = useState<Member | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/members/${id}`);
    if (res.ok) setMember(await res.json());
    else setError("Membre introuvable.");
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function patch(url: string, body: unknown) {
    const res = await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      alert(data?.error ?? "Action impossible.");
    }
    load();
  }

  if (error) return <p className="font-ui text-sm text-garnet">{error}</p>;
  if (!member) return <p className="font-ui text-sm text-bone/50">Chargement...</p>;

  const memberName = member.displayName || member.discordTag;

  function toggleArchive() {
    const action = member!.isArchived ? "réactiver" : "archiver";
    if (!confirm(`Confirmer : ${action} ${memberName} ?`)) return;
    patch(`/api/members/${id}`, { isArchived: !member!.isArchived });
  }

  return (
    <div className="space-y-6">
      <Link href="/membres" className="font-ui text-xs text-bone/50 hover:text-bone focus-ring underline">
        ← Tous les membres
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-lg text-bone">{memberName}</h1>
          <p className="font-ui text-sm text-bone/50">
            {ROLE_LABELS[member.siteRole]}
            {member.isArchived && " · Parti(e)"}
          </p>
        </div>
        <button
          onClick={toggleArchive}
          className={`font-ui text-xs focus-ring underline ${
            member.isArchived ? "text-moss hover:text-bone" : "text-bone/50 hover:text-garnet"
          }`}
        >
          {member.isArchived ? "Réactiver le membre" : "Archiver le membre"}
        </button>
      </div>

      {member.characters.length === 0 && (
        <p className="font-ui text-sm text-bone/50">Aucun personnage.</p>
      )}

      {member.characters.map((c) => {
        const endpoint = `/api/members/${id}/characters/${c.id}`;
        const count = c.loot.reduce((total, raid) => total + raid.items.length, 0);
        return (
          <section key={c.id} className="space-y-2">
            <CharacterCard
              character={c}
              siblingStatuses={member.characters.filter((o) => o.id !== c.id).map((o) => o.mainAltStatus)}
              onToggleActive={(_, isActive) => patch(endpoint, { isActive })}
              onUpdated={load}
              endpoint={endpoint}
              unlockMainAlt
            />
            {count === 0 ? (
              <p className="font-ui text-xs text-bone/40 px-4">Aucun butin enregistré.</p>
            ) : (
              <details className="px-4">
                <summary className="font-ui text-sm text-amber cursor-pointer focus-ring">
                  Butin reçu ({count})
                </summary>
                <ul className="mt-2 space-y-3">
                  {c.loot.map((raid) => (
                    <li key={`${raid.raidId}-${raid.raidName}`}>
                      <Link
                        href={`/raids/${raid.raidId}`}
                        className="font-ui text-xs text-bone/60 hover:text-bone focus-ring underline"
                      >
                        {raid.raidName} · {new Date(raid.date).toLocaleDateString("fr-FR")}
                      </Link>
                      {raid.items.map((item, i) => (
                        <a
                          key={i}
                          href={wowheadItemUrl(item.id)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block w-fit font-ui text-sm text-gold hover:text-bone focus-ring underline"
                        >
                          {item.name}
                        </a>
                      ))}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        );
      })}
    </div>
  );
}
