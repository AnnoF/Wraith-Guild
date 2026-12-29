import { describe, expect, it, vi } from "vitest";

// Le module importe le client Prisma (pilote pg) : inutile ici, seules les
// fonctions pures sont testées.
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { buildSlots, compositionImageSize } from "@/lib/compositionImage";

const mage = { name: "Aelrin", charClass: "MAGE", spec: "Frost", offSpec: "Fire" };

describe("buildSlots", () => {
  it("place chaque personnage à son slot et laisse les autres vides", () => {
    const slots = buildSlots(10, [{ slot: 3, spec: null, character: mage }]);
    expect(slots).toHaveLength(10);
    expect(slots[3]).toMatchObject({ name: "Aelrin", label: "Mage · Frost" });
    expect(slots.filter((s) => s === null)).toHaveLength(9);
  });

  it("utilise la spé choisie pour la run si elle est valide", () => {
    const slots = buildSlots(10, [{ slot: 0, spec: "Fire", character: mage }]);
    expect(slots[0]?.label).toBe("Mage · Fire");
  });

  it("ignore un slot hors grille", () => {
    expect(buildSlots(10, [{ slot: 12, spec: null, character: mage }]).every((s) => s === null)).toBe(true);
  });
});

describe("compositionImageSize", () => {
  it("40 joueurs : 2 rangées de 4 groupes", () => {
    expect(compositionImageSize(40).rows).toEqual([[0, 1, 2, 3], [4, 5, 6, 7]]);
  });
  it("25 joueurs : 2 puis 3 groupes", () => {
    expect(compositionImageSize(25).rows).toEqual([[0, 1], [2, 3, 4]]);
  });
  it("une plus grande grille donne une image plus haute", () => {
    expect(compositionImageSize(40).height).toBeGreaterThan(compositionImageSize(10).height);
  });
});
