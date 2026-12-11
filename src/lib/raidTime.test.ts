import { describe, expect, it } from "vitest";
import { discordTimestamp, parisHint } from "./raidTime";

const RAID = "2026-12-11T20:00:00.000Z"; // 21:00 à Paris

describe("discordTimestamp", () => {
  it("produit un horodatage en secondes", () => {
    expect(discordTimestamp(RAID)).toBe("<t:1797019200:F>");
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
