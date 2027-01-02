"use client";
import { useEffect, useState } from "react";
import { CLASS_COLORS } from "@/lib/classes";
import ClassSpecIcon from "@/components/ClassSpecIcon";
import ProfessionBadges from "@/components/ProfessionBadges";
import RaidLeadBadge from "@/components/RaidLeadBadge";
import RankBadge from "@/components/RankBadge";
import MainAltBadge from "@/components/MainAltBadge";
import RunGrid from "./RunGrid";
import StarDot from "./StarDot";
import { compareAvailability, dotInfo } from "@/lib/signupStars";
import { patchSignup, raidDateLabel, type CharacterOption, type DragPayload, type RaidDetail, type RunData, type Signup } from "./types";

interface WeekPlayer {
  userId: string;
  name: string;
  siteRole: string;
  signups: Map<string, Signup>; // par raid
}

interface Block {
  raid: RaidDetail;
  run: RunData;
  phaseNumber: number;
}

// Provenance d'un personnage glissé depuis une grille : permet de le déplacer
// d'une instance à l'autre de la semaine.
type WeekDragPayload = DragPayload & {
  from?: { raidId: string; runId: string; slot: number; spec: string | null };
};

// Disponible = peut être placé : inscrit, ou en réserve.
function isPlayable(signup: Signup | undefined) {
  return signup?.status === "INSCRIT" || signup?.status === "RESERVE";
}

// Un point par raid de la semaine, dans l'ordre des dates : vert (avec le
// nombre d'étoiles choisies) si le joueur y est disponible, orange s'il l'est
// sans avoir mis d'étoile, rouge sinon.
function AvailabilityDots({
  player,
  raids,
  characterId,
  className = "mb-1.5"
}: {
  player: WeekPlayer;
  raids: RaidDetail[];
  characterId?: string;
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap gap-1 items-center ${className}`}>
      {raids.map((raid) => {
        return (
          <StarDot
            key={raid.id}
            signup={player.signups.get(raid.id)}
            characterId={characterId}
            label={`${raidDateLabel(raid)} — ${raid.name}`}
          />
        );
      })}
    </div>
  );
}

// Vue globale : toutes les soirées de la semaine WoW qui programment la même
// instance, avec une seule liste de joueurs disponibles pour les remplir.
export default function WeekView({
  raid,
  matches,
  onError,
  onChanged
}: {
  raid: RaidDetail;
  matches: (signup: Signup) => boolean;
  onError: (message: string | null) => void;
  onChanged: () => void;
}) {
  const titles = Array.from(new Set(raid.phases.flatMap((p) => p.runs.map((r) => r.title))));
  const [weekRaids, setWeekRaids] = useState<RaidDetail[] | null>(null);
  const [selectedTitle, setSelectedTitle] = useState<string | null>(null);
  const [focusRaidId, setFocusRaidId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set()); // runId
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);

  // `raid` change à chaque rechargement par la page : la semaine suit.
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/raids/${raid.id}/week`)
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const body = await res.json();
        if (!cancelled) setWeekRaids(body.raids);
      })
      .catch(() => {
        if (!cancelled) onError("Impossible de charger la semaine.");
      });
    return () => {
      cancelled = true;
    };
  }, [raid]);

  if (!weekRaids) return <p className="font-ui text-sm text-bone/50">Chargement de la semaine...</p>;

  const title = selectedTitle ?? titles[0];
  const raids = weekRaids.filter((r) => r.phases.some((p) => p.runs.some((run) => run.title === title)));
  const blocks: Block[] = raids.flatMap((r) =>
    r.phases.flatMap((phase, i) =>
      phase.runs.filter((run) => run.title === title).map((run) => ({ raid: r, run, phaseNumber: i + 1 }))
    )
  );
  const focusRaid = raids.find((r) => r.id === focusRaidId) ?? null;
  const scope = focusRaid ? [focusRaid] : raids;

  const players = new Map<string, WeekPlayer>();
  raids.forEach((r) =>
    r.signups.forEach((s) => {
      const player = players.get(s.user.id) ?? {
        userId: s.user.id,
        name: s.user.discordTag,
        siteRole: s.user.siteRole,
        signups: new Map<string, Signup>()
      };
      player.signups.set(r.id, s);
      players.set(s.user.id, player);
    })
  );

  // Personnages placés sur cette instance dans la semaine, par joueur.
  const placedByUser = new Map<string, { block: Block; character: CharacterOption }[]>();
  blocks.forEach((block) => {
    block.run.placements.forEach((p) => {
      const userId = block.raid.signups.find((s) => s.id === p.signupId)?.user.id;
      if (!userId) return;
      placedByUser.set(userId, [...(placedByUser.get(userId) ?? []), { block, character: p.character }]);
    });
  });

  // Les filtres rôle/classe/recherche de la page s'appliquent à l'ensemble des
  // personnages que le joueur propose sur la période affichée.
  const rows = Array.from(players.values())
    .map((player) => {
      const signups = scope.flatMap((r) => player.signups.get(r.id) ?? []);
      const playable = signups.filter(isPlayable);
      const offered = new Map<string, CharacterOption>();
      (playable.length ? playable : signups).forEach((s) => s.user.characters.forEach((c) => offered.set(c.id, c)));
      const characters = Array.from(offered.values());
      return {
        player,
        signups,
        playable,
        characters,
        free: characters.filter((c) => !c.lockedTitles.includes(title))
      };
    })
    .filter((row) => row.signups.length > 0)
    .filter((row) => matches({ ...row.signups[0], user: { ...row.signups[0].user, characters: row.characters } }))
    .sort(
      (a, b) =>
        // Les moins disponibles d'abord (plus de rouge, puis d'orange, puis de
        // vert sur les raids de la semaine), puis par nom.
        compareAvailability(
          raids.map((r) => dotInfo(a.player.signups.get(r.id)).color),
          raids.map((r) => dotInfo(b.player.signups.get(r.id)).color)
        ) || a.player.name.localeCompare(b.player.name, "fr")
    );

  const pool = rows.filter((row) => row.playable.length > 0 && (row.free.length > 0 || row.characters.length === 0));
  // Avec un raid filtré, ses inscrits placés ailleurs dans la semaine restent
  // listés : leur personnage est pris, ils ne doivent pas disparaître.
  const placed = rows.filter((row) => placedByUser.has(row.player.userId));
  const absents = rows.filter((row) => row.playable.length === 0);

  async function patch(raidId: string, data: Record<string, unknown>): Promise<boolean> {
    const res = await patchSignup(raidId, data);
    if (res.ok) {
      onError(null);
      return true;
    }
    const body = await res.json().catch(() => ({}));
    onError(body.error || "Impossible d'assigner ce personnage.");
    return false;
  }

  async function place(block: Block, slot: number, payload: WeekDragPayload) {
    const player = players.get(payload.userId);
    if (!player) return;
    const signup = player.signups.get(block.raid.id);
    if (!signup || !isPlayable(signup)) {
      onError(`${player.name} n'est pas disponible sur le raid du ${raidDateLabel(block.raid)}.`);
      return;
    }
    if (!signup.user.characters.some((c) => c.id === payload.characterId)) {
      onError(`${player.name} n'a pas proposé ce personnage pour le raid du ${raidDateLabel(block.raid)}.`);
      return;
    }

    // Venant d'une autre instance : on libère d'abord l'ancienne place (sinon
    // le verrou hebdomadaire refuse), et on la rend si le placement échoue.
    const from = payload.from && payload.from.runId !== block.run.id ? payload.from : null;
    if (from && !(await patch(from.raidId, { userId: payload.userId, runId: from.runId, slot: null }))) return;

    const ok = await patch(block.raid.id, {
      userId: payload.userId,
      runId: block.run.id,
      characterId: payload.characterId,
      slot,
      ...(from?.spec ? { spec: from.spec } : {})
    });
    if (!ok && from) {
      await fetch(`/api/raids/${from.raidId}/signup`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: payload.userId,
          runId: from.runId,
          characterId: payload.characterId,
          slot: from.slot,
          spec: from.spec,
          // On rend une place que le personnage occupait déjà.
          continueRaid: true
        })
      });
    }
    onChanged();
  }

  function dragStart(e: React.DragEvent, payload: WeekDragPayload) {
    e.dataTransfer.setData("application/json", JSON.stringify(payload));
    e.dataTransfer.effectAllowed = "move";
  }

  async function setSignupStatus(userId: string, status: "INSCRIT" | "RESERVE") {
    if (!focusRaid) return;
    await patch(focusRaid.id, { userId, status });
    onChanged();
  }

  function toggleCollapsed(runId: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(runId)) next.delete(runId);
      else next.add(runId);
      return next;
    });
  }

  // Double-clic : premier emplacement libre, quand le raid filtré n'a qu'une
  // instance de ce titre (sinon la destination serait ambiguë).
  const focusBlocks = focusRaid ? blocks.filter((b) => b.raid.id === focusRaid.id) : blocks;
  const quickBlock = focusBlocks.length === 1 ? focusBlocks[0] : null;

  function quickAssign(userId: string, characterId: string) {
    if (!quickBlock) return;
    const taken = new Set(quickBlock.run.placements.map((p) => p.slot));
    for (let slot = 0; slot < quickBlock.run.size; slot++) {
      if (!taken.has(slot)) {
        place(quickBlock, slot, { userId, characterId });
        return;
      }
    }
  }

  const listClass = "grid grid-cols-4 lg:grid-cols-2 gap-2";
  const emptyClass = "col-span-4 lg:col-span-2 font-ui text-sm text-bone/50";

  return (
    <div className="space-y-4">
      {titles.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {titles.map((t) => (
            <button
              key={t}
              onClick={() => {
                setSelectedTitle(t);
                setFocusRaidId(null);
              }}
              className={`font-ui text-xs px-3 py-1.5 border rounded-full focus-ring ${
                t === title ? "bg-gold text-void border-gold font-medium" : "border-bone/20 text-bone/60 hover:text-bone"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      {focusRaid && (
        <div className="flex flex-wrap items-center gap-3 font-ui text-xs text-bone/60">
          <span>
            Joueurs affichés : inscrits du {raidDateLabel(focusRaid)} — {focusRaid.name}
          </span>
          <button
            onClick={() => setFocusRaidId(null)}
            className="px-3 py-1.5 border border-gold text-gold rounded-full focus-ring"
          >
            Voir tous les joueurs de la semaine
          </button>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6">
        <div className="lg:w-1/4">
          <p className="font-display text-xs text-bone/50 mb-2">À placer</p>
          <div className={listClass}>
            {pool.length === 0 && <p className={emptyClass}>Aucun joueur disponible.</p>}
            {pool.map(({ player, playable, characters, free }) => {
              const benched = playable.every((s) => s.status === "RESERVE");
              const wantsBench = playable.every((s) => s.wantsBench);
              return (
                <div key={player.userId} className="gilt-frame rounded-xs bg-char px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-ui text-sm text-bone">{player.name}</p>
                    {focusRaid && (
                      <button
                        onClick={() => setSignupStatus(player.userId, benched ? "INSCRIT" : "RESERVE")}
                        title={benched ? "Retirer de la réserve" : "Mettre en réserve (bench) sur ce raid"}
                        className="font-ui text-xs text-bone/30 hover:text-amber focus-ring shrink-0"
                      >
                        {benched ? "Réinscrire" : "Bench"}
                      </button>
                    )}
                  </div>
                  {(benched || wantsBench) && (
                    <p className="font-ui text-xs text-bone/40">{benched ? "Réserve" : "Préférence bench"}</p>
                  )}
                  {focusRaid && playable[0].comment && (
                    <p className="font-ui text-xs text-bone/30 mt-0.5">{playable[0].comment}</p>
                  )}
                  <div className="mt-1.5 space-y-1">
                    {characters.length === 0 && <p className="font-ui text-xs text-bone/30">Aucun personnage actif</p>}
                    {free.map((c) => {
                      const color = CLASS_COLORS[c.class];
                      return (
                        <div key={c.id}>
                        <AvailabilityDots player={player} raids={raids} characterId={c.id} className="mb-0.5" />
                        <div
                          draggable
                          onDragStart={(e) => dragStart(e, { userId: player.userId, characterId: c.id })}
                          onDoubleClick={() => quickAssign(player.userId, c.id)}
                          title={quickBlock ? "Double-clic pour placer automatiquement" : undefined}
                          style={{ backgroundColor: `${color}66`, borderColor: `${color}B3` }}
                          className={`${
                            benched || wantsBench ? "bench-strike " : ""
                          }relative flex items-center gap-1.5 font-ui text-xs px-2 py-1 border text-bone cursor-grab active:cursor-grabbing`}
                        >
                          <RankBadge siteRole={player.siteRole} />
                          <ClassSpecIcon wowClass={c.class} spec={c.spec} offSpec={c.offSpec} />
                          <span>{c.name}</span>
                          {c.canRaidLead && <RaidLeadBadge />}
                          <ProfessionBadges character={c} />
                          <MainAltBadge status={c.mainAltStatus} />
                        </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Le padding du bas laisse le dernier raid remonter jusqu'en haut de
            la colonne au lieu de rester collé en bas. */}
        <div className="lg:w-1/2 space-y-4 lg:sticky lg:top-4 lg:self-start lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto lg:pb-[calc(100vh-14rem)]">
          {blocks.map((block) => {
            const { run } = block;
            const isCollapsed = collapsed.has(run.id);
            const focused = focusRaid?.id === block.raid.id;
            const severalInRaid = blocks.filter((b) => b.raid.id === block.raid.id).length > 1;
            const signupById = new Map(block.raid.signups.map((s) => [s.id, s]));
            return (
              <div key={run.id} className="space-y-2">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="font-display text-xs text-bone/60">
                    {run.title} <span className="text-bone/30">({run.size} joueurs)</span>
                  </p>
                  <p className="font-ui text-xs text-bone">
                    {raidDateLabel(block.raid)}
                    <span className="text-bone/40">
                      {" "}
                      — {block.raid.name}
                      {severalInRaid && ` · phase ${block.phaseNumber}`} · {run.placements.length}/{run.size}
                    </span>
                  </p>
                  <div className="flex items-center gap-2 ml-auto">
                    <button
                      onClick={() => setFocusRaidId(focused ? null : block.raid.id)}
                      aria-pressed={focused}
                      className={`font-ui text-xs px-2.5 py-1 border rounded-full focus-ring ${
                        focused ? "bg-gold text-void border-gold" : "border-bone/20 text-bone/60 hover:text-bone"
                      }`}
                    >
                      Ses inscrits
                    </button>
                    <button
                      onClick={() => toggleCollapsed(run.id)}
                      aria-expanded={!isCollapsed}
                      aria-label={isCollapsed ? "Déplier ce raid" : "Masquer ce raid"}
                      title={isCollapsed ? "Déplier ce raid" : "Masquer ce raid"}
                      className="font-ui text-xs px-2.5 py-1 border border-bone/20 text-bone/60 hover:text-bone rounded-full focus-ring"
                    >
                      {isCollapsed ? "∨" : "∧"}
                    </button>
                  </div>
                </div>
                {!isCollapsed && (
                  <RunGrid
                    run={run}
                    dragOverSlot={dragOverSlot}
                    setDragOverSlot={setDragOverSlot}
                    onDrop={(e, slot) => {
                      const raw = e.dataTransfer.getData("application/json");
                      if (raw) place(block, slot, JSON.parse(raw));
                    }}
                    siteRoleFor={(signupId) => signupById.get(signupId)?.user.siteRole}
                    onDragStartPlacement={(e, p) =>
                      dragStart(e, {
                        userId: signupById.get(p.signupId)?.user.id ?? "",
                        characterId: p.characterId,
                        from: { raidId: block.raid.id, runId: run.id, slot: p.slot, spec: p.spec }
                      })
                    }
                    onSpecChange={async (p, spec) => {
                      await patch(block.raid.id, {
                        userId: signupById.get(p.signupId)?.user.id,
                        runId: run.id,
                        slot: p.slot,
                        characterId: p.characterId,
                        spec
                      });
                      onChanged();
                    }}
                    onRemove={async (p) => {
                      await patch(block.raid.id, { userId: signupById.get(p.signupId)?.user.id, runId: run.id, slot: null });
                      onChanged();
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>

        <div className="lg:w-1/4">
          <p className="font-display text-xs text-bone/50 mb-2">Placés (semaine)</p>
          <div className={listClass}>
            {placed.length === 0 && <p className={emptyClass}>Personne de placé pour l'instant.</p>}
            {placed.map(({ player }) => (
              <div key={player.userId} className="gilt-frame rounded-xs bg-char px-3 py-2.5">
                <p className="font-ui text-sm text-bone">{player.name}</p>
                <div className="mt-1.5 space-y-1">
                  {(placedByUser.get(player.userId) ?? []).map(({ block, character }) => (
                    <div key={block.run.id}>
                      <AvailabilityDots player={player} raids={raids} characterId={character.id} className="mb-0.5" />
                      {/* Glissable vers une autre soirée pour reconduire un
                          raid non terminé, sans quitter sa place actuelle. */}
                      <div
                        draggable
                        onDragStart={(e) => dragStart(e, { userId: player.userId, characterId: character.id })}
                        title="Glisser dans une autre soirée pour poursuivre avec la même ID"
                        style={{ backgroundColor: `${CLASS_COLORS[character.class]}66`, borderColor: "var(--amber)" }}
                        className="flex items-center gap-1.5 font-ui text-xs px-2 py-1 border text-bone cursor-grab active:cursor-grabbing"
                      >
                        <RankBadge siteRole={player.siteRole} />
                        <ClassSpecIcon wowClass={character.class} spec={character.spec} offSpec={character.offSpec} />
                        <span>{character.name}</span>
                        <MainAltBadge status={character.mainAltStatus} />
                      </div>
                      <p className="font-ui text-xs text-bone/40">{raidDateLabel(block.raid)}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {absents.length > 0 && (
            <>
              <p className="font-display text-xs text-bone/50 mt-4 mb-2">Absents</p>
              <div className={listClass}>
                {absents.map(({ player }) => (
                  <div key={player.userId} className="gilt-frame rounded-xs bg-char px-3 py-2.5 opacity-40">
                    <AvailabilityDots player={player} raids={raids} />
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-ui text-sm text-bone">{player.name}</p>
                      {focusRaid && (
                        <button
                          onClick={() => setSignupStatus(player.userId, "INSCRIT")}
                          className="font-ui text-xs text-bone/40 hover:text-moss focus-ring shrink-0"
                        >
                          Réinscrire
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
