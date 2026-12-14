import { describe, expect, it } from "vitest";
import { raidSessions, sessionLabel, sessionsError, shiftSessions } from "./raidSessions";

// Fuseau forcé à Europe/Paris par le script `npm test`.
const evening = (day: number) => ({
  start: new Date(2026, 11, day, 20, 30).toISOString(),
  end: new Date(2026, 11, day + 1, 0, 0).toISOString()
});

describe("sessionsError", () => {
  // Décembre 2026 : le 16 est un mercredi, le 22 un mardi.
  it("accepte du mercredi au mardi d'une même semaine d'ID", () => {
    expect(sessionsError([evening(16), evening(22)])).toBeNull();
  });

  it("refuse une soirée après le reset du mercredi", () => {
    expect(sessionsError([evening(16), evening(23)])).toMatch(/semaine d'ID/);
    expect(sessionsError([evening(22), evening(23)])).toMatch(/semaine d'ID/);
  });

  it("refuse une soirée qui déborde sur le reset", () => {
    const overReset = { start: new Date(2026, 11, 22, 23, 0).toISOString(), end: new Date(2026, 11, 23, 4, 0).toISOString() };
    expect(sessionsError([evening(16), overReset])).toMatch(/semaine d'ID/);
  });

  it("refuse les chevauchements et le désordre", () => {
    expect(sessionsError([evening(17), evening(17)])).toMatch(/précédente/);
    expect(sessionsError([evening(18), evening(17)])).toMatch(/précédente/);
  });

  it("refuse une date manquante ou une fin avant le début", () => {
    expect(sessionsError([evening(16), { start: "", end: "" }])).toMatch(/un début et une fin/);
    expect(sessionsError([{ start: evening(16).end, end: evening(16).start }])).toMatch(/finir après/);
  });
});

describe("raidSessions", () => {
  const raid = { date: evening(16).start, endTime: evening(18).end };

  it("renvoie une seule soirée pour un raid non séparé", () => {
    expect(raidSessions({ ...raid, sessions: null })).toEqual([{ start: raid.date, end: raid.endTime }]);
  });

  it("renvoie les soirées enregistrées d'un raid séparé", () => {
    const sessions = [evening(16), evening(18)];
    expect(raidSessions({ ...raid, sessions })).toEqual(sessions);
  });
});

describe("shiftSessions", () => {
  it("garde l'heure de Paris d'une semaine à l'autre", () => {
    expect(shiftSessions([evening(16)], 1)).toEqual([evening(23)]);
  });
});

describe("sessionLabel", () => {
  it("affiche le jour et le créneau", () => {
    expect(sessionLabel(evening(16), "Europe/Paris")).toBe("mercredi 16 décembre, 20:30 – 00:00");
  });
});
