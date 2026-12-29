// Capture d'une composition de raid en image PNG (une par instance), jointe
// à l'annonce Discord de publication. Rendu côté serveur avec next/og
// (satori) : pas de navigateur, pas de capture d'écran de la page.
// Serveur uniquement (accès base).
import { ImageResponse } from "next/og";
import { prisma } from "@/lib/prisma";
import { CLASS_COLORS, CLASS_LABELS, resolvePlacementSpec, type WowClass } from "@/lib/classes";
import { GROUP_SIZE, groupRows } from "@/lib/raidGroups";

const CARD_W = 330;
const GAP = 20;
const PAD = 40;
const ROW_H = 38;
const CARD_H = 56 + GROUP_SIZE * ROW_H + 16;
const HEADER_H = 110;

export interface CompositionSlot {
  name: string;
  label: string; // « Mage · Frost »
  color: string;
}

export interface CompositionRun {
  title: string;
  phaseLabel: string | null; // « Phase 2 » quand la soirée en a plusieurs
  size: number;
  slots: (CompositionSlot | null)[]; // une entrée par position de la grille
}

// Répartit les placements d'une instance dans sa grille (une case par slot,
// null pour une place vide).
export function buildSlots(
  size: number,
  placements: {
    slot: number;
    spec: string | null;
    character: { name: string; charClass: string; spec: string; offSpec?: string | null };
  }[]
): (CompositionSlot | null)[] {
  const slots: (CompositionSlot | null)[] = Array.from({ length: size }, () => null);
  for (const p of placements) {
    if (p.slot < 0 || p.slot >= size) continue;
    const cls = p.character.charClass as WowClass;
    const spec = resolvePlacementSpec(p.character, p.spec);
    slots[p.slot] = {
      name: p.character.name,
      label: `${CLASS_LABELS[cls] ?? p.character.charClass} · ${spec}`,
      color: CLASS_COLORS[cls] ?? "#F1E6C9"
    };
  }
  return slots;
}

function GroupCard({ index, slots }: { index: number; slots: (CompositionSlot | null)[] }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: CARD_W,
        height: CARD_H,
        background: "#122A2E",
        border: "1px solid rgba(212,175,55,0.45)",
        borderRadius: 4,
        padding: "12px 14px"
      }}
    >
      <div style={{ display: "flex", color: "#D4AF37", fontSize: 22, fontWeight: 700, height: 32 }}>
        {`Groupe ${index + 1}`}
      </div>
      <div style={{ display: "flex", height: 12 }} />
      {slots.map((s, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", height: ROW_H }}>
          {s ? (
            <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.1 }}>
              <div style={{ display: "flex", color: s.color, fontSize: 20, fontWeight: 700 }}>{s.name}</div>
              <div style={{ display: "flex", color: "rgba(241,230,201,0.55)", fontSize: 12 }}>{s.label}</div>
            </div>
          ) : (
            <div style={{ display: "flex", color: "rgba(241,230,201,0.2)", fontSize: 18 }}>—</div>
          )}
        </div>
      ))}
    </div>
  );
}

export function compositionImageSize(size: number) {
  const numGroups = Math.ceil(size / GROUP_SIZE);
  const rows = groupRows(size, numGroups);
  const cols = Math.max(...rows.map((r) => r.length));
  return {
    rows,
    width: Math.max(760, cols * CARD_W + (cols - 1) * GAP + PAD * 2),
    height: HEADER_H + rows.length * CARD_H + (rows.length - 1) * GAP + PAD
  };
}

export async function renderCompositionImage(
  raid: { name: string; dateLabel: string },
  run: CompositionRun
): Promise<Uint8Array> {
  const { rows, width, height } = compositionImageSize(run.size);
  const title = run.phaseLabel ? `${run.title} — ${run.phaseLabel}` : run.title;

  const res = new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "100%",
          background: "#0B1E22",
          padding: `24px ${PAD}px ${PAD}px`
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", height: HEADER_H - 24 }}>
          <div style={{ display: "flex", color: "#D4AF37", fontSize: 38, fontWeight: 700 }}>{title}</div>
          <div style={{ display: "flex", color: "#F1E6C9", fontSize: 22, marginTop: 6 }}>
            {`${raid.name} · ${raid.dateLabel}`}
          </div>
        </div>
        {rows.map((row, ri) => (
          <div key={ri} style={{ display: "flex", marginTop: ri === 0 ? 0 : GAP }}>
            {row.map((g, ci) => (
              <div key={g} style={{ display: "flex", marginLeft: ci === 0 ? 0 : GAP }}>
                <GroupCard index={g} slots={run.slots.slice(g * GROUP_SIZE, (g + 1) * GROUP_SIZE)} />
              </div>
            ))}
          </div>
        ))}
      </div>
    ),
    { width, height }
  );
  return new Uint8Array(await res.arrayBuffer());
}

// Une image par instance programmée du raid, dans l'ordre du déroulement.
// Renvoie [] au moindre problème : l'annonce part alors sans image.
export async function renderRaidCompositionImages(raidId: string): Promise<{ filename: string; data: Uint8Array }[]> {
  try {
    const raid = await prisma.raid.findUnique({
      where: { id: raidId },
      include: {
        phases: {
          orderBy: { order: "asc" },
          include: {
            runs: {
              orderBy: { order: "asc" },
              include: { placements: { include: { character: true }, orderBy: { slot: "asc" } } }
            }
          }
        }
      }
    });
    if (!raid) return [];

    const dateLabel = raid.date.toLocaleString("fr-FR", {
      timeZone: "Europe/Paris",
      weekday: "long",
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit"
    });
    const multiPhase = raid.phases.length > 1;
    const images: { filename: string; data: Uint8Array }[] = [];
    for (const [pi, phase] of raid.phases.entries()) {
      for (const run of phase.runs) {
        if (run.placements.length === 0) continue;
        const data = await renderCompositionImage(
          { name: raid.name, dateLabel },
          {
            title: run.title,
            phaseLabel: multiPhase ? `Phase ${pi + 1}` : null,
            size: run.size,
            slots: buildSlots(run.size, run.placements)
          }
        );
        images.push({ filename: `composition-${images.length + 1}.png`, data });
      }
    }
    // Discord accepte au plus 10 fichiers par message.
    return images.slice(0, 10);
  } catch (err) {
    console.error("Image de composition non générée :", err);
    return [];
  }
}
