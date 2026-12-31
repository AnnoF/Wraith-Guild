"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { CLASS_LABELS, CLASS_COLORS, resolvePlacementSpec, type WowClass } from "@/lib/classes";
import type { Profession } from "@/lib/professions";
import { GROUP_SIZE, GRID_COLS, groupRows } from "@/lib/raidGroups";
import ClassSpecIcon from "@/components/ClassSpecIcon";
import ProfessionBadges from "@/components/ProfessionBadges";
import RaidLeadBadge from "@/components/RaidLeadBadge";
import RaidReport from "@/components/RaidReport";
import SplitRaidDialog from "@/components/SplitRaidDialog";
import { raidSessions, sessionLabel, type RaidSession } from "@/lib/raidSessions";
import type { PlayerLoot } from "@/lib/lootReport";
import { parisHint, timeRemaining } from "@/lib/raidTime";
import type { MainAltStatus } from "@/lib/mainAlt";
import { MAX_STARS, STAR_LABELS } from "@/lib/signupStars";

interface AssignedCharacter {
  id: string;
  name: string;
  class: WowClass;
  spec: string;
  offSpec?: string | null;
  professions: { profession: Profession; isMaxed: boolean; isSkinner315: boolean }[];
  canRaidLead: boolean;
}

interface PlacementData {
  id: string;
  slot: number;
  signupId: string;
  spec?: string | null;
  character: AssignedCharacter;
}

interface RunData {
  id: string;
  title: string;
  size: number;
  order: number;
  lootReport: PlayerLoot[] | null;
  warcraftLogsUrl: string | null;
  placements: PlacementData[];
}

interface PhaseData {
  id: string;
  order: number;
  runs: RunData[];
}

interface MyCharacter {
  id: string;
  name: string;
  class: WowClass;
  spec: string;
  isActive: boolean;
  raidReady: boolean;
  mainAltStatus: MainAltStatus;
}

interface Signup {
  id: string;
  status: "INSCRIT" | "RESERVE" | "ABSENT" | "DESISTE";
  comment: string | null;
  wantsBench: boolean;
  user: { id: string; discordTag: string };
}

interface RaidDetail {
  id: string;
  name: string;
  date: string;
  endTime: string;
  sessions: RaidSession[] | null;
  status: string;
  notes: string | null;
  signupDeadline: string | null;
  compositionPublished: boolean;
  phases: PhaseData[];
  signups: Signup[];
}

function findPlacement(phase: PhaseData, signupId: string): { run: RunData; placement: PlacementData } | null {
  for (const run of phase.runs) {
    const placement = run.placements.find((p) => p.signupId === signupId);
    if (placement) return { run, placement };
  }
  return null;
}

export default function RaidDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const [raid, setRaid] = useState<RaidDetail | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  // Inscription en attente du « Bien compris » (raid en plusieurs soirées).
  const [pendingSignup, setPendingSignup] = useState(false);

  const [myCharacters, setMyCharacters] = useState<MyCharacter[]>([]);
  // Personnages proposés → étoiles (0 = bench … 4 = très envie, 5 = ne joue
  // pas). Un personnage absent de la table n'est pas coché.
  const [stars, setStars] = useState<Record<string, number>>({});
  const characterIds = Object.keys(stars);

  async function load() {
    const res = await fetch(`/api/raids/${id}`);
    if (res.ok) setRaid(await res.json());
  }

  useEffect(() => {
    load();
  }, [id]);

  useEffect(() => {
    fetch("/api/characters")
      .then((res) => (res.ok ? res.json() : []))
      .then((list: MyCharacter[]) => {
        const active = list.filter((c) => c.isActive && c.raidReady);
        setMyCharacters(active);
        // Par défaut seul le main est coché (à 0 étoile), les alts ne le sont
        // pas ; sans main déclaré, le premier personnage fait office de main.
        const main = active.find((c) => c.mainAltStatus === "MAIN") ?? active[0];
        setStars((prev) => (Object.keys(prev).length ? prev : main ? { [main.id]: 0 } : {}));
      });
  }, []);

  async function submitSignup(status: "INSCRIT" | "ABSENT") {
    setError(null);
    const res = await fetch(`/api/raids/${id}/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        comment: comment || undefined,
        status,
        characters: status === "INSCRIT" ? characterIds.map((cid) => ({ id: cid, stars: stars[cid] })) : undefined
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Impossible d'enregistrer votre statut.");
      return;
    }
    setComment("");
    load();
  }

  // S'inscrire à un raid en plusieurs soirées demande d'abord confirmation
  // que l'on a vu les dates.
  function requestSignup() {
    if (raid && raidSessions(raid).length > 1) setPendingSignup(true);
    else submitSignup("INSCRIT");
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    if (characterIds.length === 0) return;
    requestSignup();
  }

  async function handleMarkAbsent() {
    await submitSignup("ABSENT");
  }

  async function handleWithdraw() {
    await fetch(`/api/raids/${id}/signup`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({})
    });
    load();
  }

  if (!raid) return <p className="font-ui text-sm text-bone/50">Chargement...</p>;

  const mySignup = raid.signups.find((s) => s.user.id === session?.user.id);
  const canSignup = !mySignup || mySignup.status === "DESISTE";
  const isAbsent = mySignup?.status === "ABSENT";

  const canConfigure = session?.user.siteRole === "OFFICIER" || session?.user.siteRole === "ADMINISTRATEUR";

  const showComposition = raid.compositionPublished || raid.status === "TERMINE" || canConfigure;

  const sessions = raidSessions(raid);
  const isSplit = sessions.length > 1;
  const parisStart = parisHint(raid.date);
  const parisDeadline = raid.signupDeadline ? parisHint(raid.signupDeadline) : null;

  const deadlineRemaining =
    raid.status === "OUVERT" && raid.signupDeadline ? timeRemaining(raid.signupDeadline) : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link href="/dashboard/raids-a-venir" className="font-ui text-xs text-bone/50 hover:text-bone">
          ← Retour aux raids à venir
        </Link>
        {canConfigure && (
          <Link
            href={`/officier/raids/${id}/composition`}
            className="font-ui text-xs text-amber hover:text-bone focus-ring underline"
          >
            Gérer la composition
          </Link>
        )}
      </div>

      <div className="gilt-frame rounded-xs bg-char p-5">
        <p className="font-display text-xl text-bone mb-1">{raid.name}</p>
        {isSplit ? (
          <div className="font-ui text-sm text-bone/60">
            <p className="text-amber">En {sessions.length} soirées (heure locale) :</p>
            <ul>
              {sessions.map((s) => {
                const paris = parisHint(s.start);
                return (
                  <li key={s.start}>
                    {sessionLabel(s)}
                    {paris && <span className="text-amber"> · début {paris}</span>}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <p className="font-ui text-sm text-bone/60">
            {new Date(raid.date).toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "short" })}
            {" – "}
            {new Date(raid.endTime).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
            {" (heure locale)"}
            {parisStart && <span className="text-amber"> · début {parisStart}</span>}
          </p>
        )}
        {raid.signupDeadline && (
          <p className="font-ui text-xs text-bone/40 mt-1">
            Inscriptions avant le{" "}
            {new Date(raid.signupDeadline).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}
            {parisDeadline && ` · ${parisDeadline}`}
            {deadlineRemaining && <span className="text-amber"> (dans {deadlineRemaining})</span>}
          </p>
        )}
        {raid.notes && <p className="font-ui text-sm text-bone/70 mt-3">{raid.notes}</p>}
      </div>

      {raid.status === "TERMINE" && (
        <RaidReport
          raidId={raid.id}
          runs={raid.phases.flatMap((phase, pi) =>
            phase.runs.map((run) => ({
              id: run.id,
              label: raid.phases.length > 1 ? `Phase ${pi + 1} · ${run.title}` : run.title,
              lootReport: run.lootReport,
              warcraftLogsUrl: run.warcraftLogsUrl
            }))
          )}
          canEdit={canConfigure}
          onSaved={load}
        />
      )}

      {raid.status === "OUVERT" && canSignup && (
        <form onSubmit={handleSignup} className="gilt-frame rounded-xs bg-char p-5 flex flex-wrap items-end gap-3">
          <div>
            <p className="font-ui text-xs uppercase tracking-wide text-bone/60 mb-1">
              Personnage(s) à proposer et envie de jouer
            </p>
            {myCharacters.length === 0 ? (
              <p className="font-ui text-xs text-garnet">
                Aucun personnage apte à raid : coche « Apte à raid » dans « Mes personnages ».
              </p>
            ) : (
              <div className="space-y-2" role="group" aria-label="Personnages à proposer">
                {myCharacters.map((c) => {
                  const checked = c.id in stars;
                  const value = stars[c.id] ?? 0;
                  return (
                    <div key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <label className="flex items-center gap-2 font-ui text-sm text-bone/80">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setStars((prev) => {
                              const next = { ...prev };
                              if (c.id in next) delete next[c.id];
                              else next[c.id] = 0;
                              return next;
                            })
                          }
                          className="accent-gold"
                        />
                        {c.name} — {CLASS_LABELS[c.class]} ({c.spec})
                      </label>
                      {checked && (
                        <div className="flex items-center gap-2">
                          <div className="flex" role="radiogroup" aria-label={`Envie de jouer avec ${c.name}`}>
                            {Array.from({ length: MAX_STARS }, (_, i) => i + 1).map((n) => (
                              <button
                                key={n}
                                type="button"
                                role="radio"
                                aria-checked={value === n}
                                aria-label={`${n} étoile${n > 1 ? "s" : ""} : ${STAR_LABELS[n]}`}
                                title={`${n} ★ — ${STAR_LABELS[n]}`}
                                onClick={() => setStars((prev) => ({ ...prev, [c.id]: value === n ? 0 : n }))}
                                className={`px-0.5 text-lg leading-none focus-ring ${
                                  n <= value ? "text-gold" : "text-bone/25 hover:text-bone/60"
                                }`}
                              >
                                ★
                              </button>
                            ))}
                          </div>
                          <span className="font-ui text-xs text-bone/60">
                            {value} ★ — {STAR_LABELS[value]}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="font-ui text-xs uppercase tracking-wide text-bone/60 block mb-1">
              Commentaire (optionnel)
            </label>
            <input
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Ex. dispo après 21h"
              className="w-full bg-void border border-bone/15 rounded-xs focus-ring px-3 py-2 font-ui text-sm text-bone"
            />
          </div>
          <button
            type="submit"
            disabled={characterIds.length === 0}
            className="font-display text-xs bg-gold text-void font-medium rounded-full px-5 py-2.5 focus-ring disabled:opacity-40 disabled:cursor-not-allowed"
          >
            S'inscrire
          </button>
          {!raid.compositionPublished && (
            <button
              type="button"
              onClick={handleMarkAbsent}
              className="font-ui text-xs text-bone/50 hover:text-bone focus-ring underline"
            >
              Me déclarer absent
            </button>
          )}
        </form>
      )}

      {raid.status === "OUVERT" && isAbsent && (
        <div className="gilt-frame rounded-xs bg-char p-5 flex items-center justify-between flex-wrap gap-3">
          <p className="font-ui text-sm text-bone/60">Vous vous êtes signalé absent pour ce raid.</p>
          <button
            onClick={() => requestSignup()}
            className="font-ui text-xs text-moss hover:text-bone focus-ring underline"
          >
            Je suis finalement disponible
          </button>
        </div>
      )}

      {mySignup && !canSignup && !isAbsent && (
        <div className="gilt-frame rounded-xs bg-char p-5 flex items-center justify-between flex-wrap gap-3">
          <div>
            <p className="font-ui text-sm text-bone">
              Vous êtes inscrit
              {mySignup.status === "RESERVE"
                ? " (réserve)"
                : mySignup.wantsBench
                ? " (préférence : bench)"
                : ""}
            </p>
            {mySignup.status === "INSCRIT" && (
              <p className="font-ui text-xs text-bone/50 mt-1">
                {raid.phases.map((p, i) => {
                  const found = findPlacement(p, mySignup.id);
                  return (
                    <span key={p.id} className="block">
                      Phase {i + 1} :{" "}
                      {found
                        ? `${found.placement.character.name} (${found.run.title})`
                        : raid.compositionPublished || raid.status === "TERMINE"
                        ? "en attente d'assignation"
                        : "composition pas encore publiée"}
                    </span>
                  );
                })}
              </p>
            )}
          </div>
          <div className="flex items-center gap-4">
            {!raid.compositionPublished && (
              <button
                onClick={handleMarkAbsent}
                className="font-ui text-xs text-bone/50 hover:text-bone focus-ring underline"
              >
                Me déclarer absent
              </button>
            )}
            {!raid.compositionPublished && (
              <button
                onClick={handleWithdraw}
                className="font-ui text-xs text-bone/40 hover:text-garnet focus-ring underline"
              >
                Se désinscrire
              </button>
            )}
          </div>
        </div>
      )}
      {error && <p className="font-ui text-xs text-garnet">{error}</p>}
      {pendingSignup && (
        <SplitRaidDialog
          sessions={sessions}
          onCancel={() => setPendingSignup(false)}
          onConfirm={() => {
            setPendingSignup(false);
            submitSignup("INSCRIT");
          }}
        />
      )}

      <div className="space-y-6">
        {raid.phases.map((phase, phaseIndex) => (
          <div key={phase.id}>
            {raid.phases.length > 1 && (
              <p className="font-display text-sm text-bone mb-3">Phase {phaseIndex + 1}</p>
            )}
            <div className="flex flex-wrap gap-4">
              {phase.runs.map((run) => {
                const slotMap = new Map<number, PlacementData>();
                run.placements.forEach((p) => slotMap.set(p.slot, p));
                const numGroups = Math.ceil(run.size / GROUP_SIZE);
                return (
                  <div key={run.id} className="flex-1 min-w-[280px] space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="font-display text-xs text-bone/60">{run.title}</p>
                      {showComposition && <p className="font-ui text-xs text-bone/40">{run.placements.length}/{run.size}</p>}
                    </div>
                    {!showComposition ? (
                      <p className="font-ui text-sm text-bone/50">La composition n'a pas encore été publiée.</p>
                    ) : run.placements.length === 0 ? (
                      <p className="font-ui text-sm text-bone/50">Personne de placé pour l'instant.</p>
                    ) : (
                      <div className="space-y-1">
                        {groupRows(run.size, numGroups).map((row, rowIdx) => (
                          <div key={rowIdx} className={`grid ${GRID_COLS[row.length] ?? "grid-cols-4"} gap-3`}>
                            {row.map((groupIndex) => (
                              <div key={groupIndex} className="gilt-frame rounded-xs bg-char p-3 min-w-0">
                                <p className="font-display text-xs text-bone/60 mb-2">Groupe {groupIndex + 1}</p>
                                <div className="space-y-1">
                                  {Array.from({ length: GROUP_SIZE }, (_, i) => {
                                    const slot = groupIndex * GROUP_SIZE + i;
                                    const occupant = slotMap.get(slot);
                                    const classColor = occupant ? CLASS_COLORS[occupant.character.class] : null;
                                    return (
                                      <div
                                        key={slot}
                                        style={classColor ? { backgroundColor: `${classColor}66`, borderColor: `${classColor}80` } : undefined}
                                        className={`min-h-[28px] px-2 py-1 border font-ui text-xs flex items-center gap-1.5 ${
                                          occupant ? "text-bone" : "border-dashed border-bone/10"
                                        }`}
                                      >
                                        {occupant && (
                                          <>
                                            <ClassSpecIcon
                                              wowClass={occupant.character.class}
                                              spec={resolvePlacementSpec(occupant.character, occupant.spec)}
                                            />
                                            <span className="truncate">{occupant.character.name}</span>
                                            {occupant.character.canRaidLead && <RaidLeadBadge />}
                                            <ProfessionBadges character={occupant.character} />
                                          </>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
