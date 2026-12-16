import { describe, it, expect } from "vitest";
import { canSeeApplicationInList, canSeeApplicationContent } from "./applicationAccess";

describe("canSeeApplicationInList", () => {
  it("CANDIDAT ne voit rien", () => {
    for (const s of ["EN_ATTENTE", "APPLY", "ACCEPTEE", "REFUSEE"] as const) {
      expect(canSeeApplicationInList("CANDIDAT", s)).toBe(false);
    }
  });
  it("Apply et Social voient seulement en cours et Apply", () => {
    for (const r of ["APPLY", "SOCIAL"] as const) {
      expect(canSeeApplicationInList(r, "EN_ATTENTE")).toBe(true);
      expect(canSeeApplicationInList(r, "APPLY")).toBe(true);
      expect(canSeeApplicationInList(r, "ACCEPTEE")).toBe(false);
      expect(canSeeApplicationInList(r, "REFUSEE")).toBe(false);
    }
  });
  it("Member, Officier et Admin voient tout", () => {
    for (const r of ["MEMBER", "OFFICIER", "ADMINISTRATEUR"] as const) {
      for (const s of ["EN_ATTENTE", "APPLY", "ACCEPTEE", "REFUSEE"] as const) {
        expect(canSeeApplicationInList(r, s)).toBe(true);
      }
    }
  });
});

describe("canSeeApplicationContent", () => {
  it("Member : en cours et Apply seulement", () => {
    expect(canSeeApplicationContent("MEMBER", "EN_ATTENTE", false)).toBe(true);
    expect(canSeeApplicationContent("MEMBER", "APPLY", false)).toBe(true);
    expect(canSeeApplicationContent("MEMBER", "ACCEPTEE", false)).toBe(false);
    expect(canSeeApplicationContent("MEMBER", "REFUSEE", false)).toBe(false);
  });
  it("Officier et Admin : tout", () => {
    for (const r of ["OFFICIER", "ADMINISTRATEUR"] as const) {
      for (const s of ["EN_ATTENTE", "APPLY", "ACCEPTEE", "REFUSEE"] as const) {
        expect(canSeeApplicationContent(r, s, false)).toBe(true);
      }
    }
  });
  it("Apply : uniquement sa propre candidature en Apply", () => {
    expect(canSeeApplicationContent("APPLY", "APPLY", true)).toBe(true);
    expect(canSeeApplicationContent("APPLY", "APPLY", false)).toBe(false);
    expect(canSeeApplicationContent("APPLY", "EN_ATTENTE", false)).toBe(false);
    expect(canSeeApplicationContent("APPLY", "ACCEPTEE", true)).toBe(false);
  });
  it("Social et Candidat : jamais", () => {
    for (const s of ["EN_ATTENTE", "APPLY", "ACCEPTEE", "REFUSEE"] as const) {
      expect(canSeeApplicationContent("SOCIAL", s, true)).toBe(false);
      expect(canSeeApplicationContent("CANDIDAT", s, true)).toBe(false);
    }
  });
});
