import { describe, expect, it } from "vitest";
import { discordDeadline, discordTimestamp, parisHint, timeRemaining } from "./raidTime";

const RAID = "2026-12-11T20:00:00.000Z"; // 21:00 à Paris

describe("discordTimestamp", () => {
  it("produit un horodatage en secondes", () => {
    expect(discordTimestamp(RAID)).toBe("<t:1797019200:F>");
  });
});

describe("discordDeadline", () => {
  it("ajoute le temps restant entre parenthèses", () => {
    expect(discordDeadline(RAID)).toBe("<t:1797019200:F> (<t:1797019200:R>)");
  });
});

describe("timeRemaining", () => {
  const MIN = 60_000;
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;
  const before = (ms: number) => new Date(new Date(RAID).getTime() - ms);

  it("compte en jours et heures", () => {
    expect(timeRemaining(RAID, before(2 * DAY + 3 * HOUR))).toBe("2 jours et 3 h");
    expect(timeRemaining(RAID, before(DAY + 10 * MIN))).toBe("1 jour");
  });

  it("compte en heures et minutes sous un jour", () => {
    expect(timeRemaining(RAID, before(4 * HOUR + 59 * MIN))).toBe("4 h 59 min");
    expect(timeRemaining(RAID, before(12 * HOUR))).toBe("12 h");
  });

  it("compte en minutes sous une heure", () => {
    expect(timeRemaining(RAID, before(12 * MIN))).toBe("12 min");
    expect(timeRemaining(RAID, before(30_000))).toBe("moins d'une minute");
  });

  it("ne dit rien une fois l'échéance passée", () => {
    expect(timeRemaining(RAID, before(0))).toBeNull();
    expect(timeRemaining(RAID, before(-HOUR))).toBeNull();
  });
});

describe("parisHint", () => {
  it("ne dit rien à un joueur à l'heure de Paris", () => {
    expect(parisHint(RAID, "Europe/Paris")).toBeNull();
    expect(parisHint(RAID, "Europe/Brussels")).toBeNull();
  });

  it("donne l'heure de Paris à un joueur d'un autre fuseau", () => {
    expect(parisHint(RAID, "Europe/London")).toBe("21:00 à Paris");
  });

  it("précise le jour quand il diffère", () => {
    const late = "2026-12-11T22:30:00.000Z"; // 23:30 à Paris, le lendemain à Athènes
    expect(parisHint(late, "Europe/Athens")).toMatch(/11 déc\. 23:30 à Paris$/);
  });
});
