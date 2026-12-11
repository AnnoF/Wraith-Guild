import { afterEach, describe, expect, it, vi } from "vitest";
import { addWeeksParisTime } from "./raidRecurrence";

// Le résultat ne doit pas dépendre du fuseau du serveur : chaque cas est
// rejoué sous plusieurs TZ, bien que le script "test" force Europe/Paris.
describe.each(["UTC", "Europe/Paris", "America/New_York", "Asia/Tokyo"])(
  "addWeeksParisTime (serveur en %s)",
  (timeZone) => {
    const add = (iso: string, weeks: number) => {
      vi.stubEnv("TZ", timeZone);
      return addWeeksParisTime(new Date(iso), weeks).toISOString();
    };
    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it("garde 21h à Paris au passage à l'heure d'hiver", () => {
      // 21h le 21/10/2026 (UTC+2) -> 21h le 28/10/2026 (UTC+1)
      expect(add("2026-10-21T19:00:00.000Z", 1)).toBe("2026-10-28T20:00:00.000Z");
    });

    it("garde 21h à Paris au passage à l'heure d'été", () => {
      // 21h le 24/03/2027 (UTC+1) -> 21h le 31/03/2027 (UTC+2)
      expect(add("2027-03-24T20:00:00.000Z", 1)).toBe("2027-03-31T19:00:00.000Z");
    });

    it("garde l'heure de Paris sur une année entière", () => {
      expect(add("2026-10-21T19:00:00.000Z", 52)).toBe("2027-10-20T19:00:00.000Z");
    });

    it("ne modifie pas la première occurrence", () => {
      // Second passage de 02h30 la nuit du retour à l'heure d'hiver.
      expect(add("2026-10-25T01:30:00.000Z", 0)).toBe("2026-10-25T01:30:00.000Z");
    });

    it("avance d'une heure une heure qui n'existe pas (passage à l'été)", () => {
      // 02h30 le 21/03/2027 -> 02h30 le 28/03 n'existe pas -> 03h30
      expect(add("2027-03-21T01:30:00.000Z", 1)).toBe("2027-03-28T01:30:00.000Z");
    });

    it("prend la première des deux heures ambiguës (passage à l'hiver)", () => {
      // 02h30 le 18/10/2026 -> premier 02h30 du 25/10 (encore UTC+2)
      expect(add("2026-10-18T00:30:00.000Z", 1)).toBe("2026-10-25T00:30:00.000Z");
    });
  }
);
