import { describe, it, expect } from "vitest";
import { getWowWeekRange } from "./wowWeek";

// Les instants sont donnés avec leur décalage explicite : le résultat ne
// dépend pas du fuseau de la machine qui lance les tests.

const iso = (d: Date) => d.toISOString();

describe("getWowWeekRange", () => {
  it("un mercredi après 3h (Paris) ouvre la nouvelle semaine", () => {
    // 2026-08-05 est un mercredi (UTC+2)
    const { start, end } = getWowWeekRange("2026-08-05T15:30:00+02:00");
    expect(iso(start)).toBe("2026-08-05T01:00:00.000Z");
    expect(iso(end)).toBe("2026-08-12T00:59:59.999Z");
  });

  it("un mercredi avant 3h appartient encore à la semaine précédente", () => {
    const { start } = getWowWeekRange("2026-08-05T02:59:00+02:00");
    expect(iso(start)).toBe("2026-07-29T01:00:00.000Z");
  });

  it("le reset tombe à 3h pile", () => {
    const { start } = getWowWeekRange("2026-08-05T03:00:00+02:00");
    expect(iso(start)).toBe("2026-08-05T01:00:00.000Z");
  });

  it("un autre jour recule jusqu'au mercredi précédent", () => {
    const { start } = getWowWeekRange("2026-08-09T10:00:00+02:00");
    expect(iso(start)).toBe("2026-08-05T01:00:00.000Z");
  });

  it("reste à 3h de Paris de part et d'autre du changement d'heure", () => {
    // Passage à l'heure d'hiver le dimanche 25 octobre 2026.
    const { start, end } = getWowWeekRange(new Date("2026-10-26T12:00:00+01:00"));
    expect(iso(start)).toBe("2026-10-21T01:00:00.000Z"); // 3h à UTC+2
    expect(iso(end)).toBe("2026-10-28T01:59:59.999Z"); // 3h à UTC+1
  });
});
