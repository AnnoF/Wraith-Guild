import { describe, expect, it } from "vitest";
import { compareAvailability, dotInfo, parseCharacterStars, signupStars } from "./signupStars";

describe("parseCharacterStars", () => {
  it("ignore les valeurs invalides", () => {
    expect(parseCharacterStars({ a: 2, b: 9, c: "x", d: 1.5 })).toEqual({ a: 2 });
    expect(parseCharacterStars(null)).toEqual({});
    expect(parseCharacterStars([1])).toEqual({});
  });
});

describe("signupStars", () => {
  const user = { characters: [{ id: "a" }, { id: "b" }] };

  it("prend la plus haute étoile des personnages proposés", () => {
    expect(signupStars({ user, characterStars: { a: 1, b: 3 } })).toBe(3);
  });

  it("garde 0 étoile (bench)", () => {
    expect(signupStars({ user, characterStars: { a: 0 } })).toBe(0);
  });

  it("renvoie null sans étoile", () => {
    expect(signupStars({ user, characterStars: {} })).toBeNull();
  });

  it("traite l'ancienne préférence bench comme 0 étoile", () => {
    expect(signupStars({ user, characterStars: {}, wantsBench: true })).toBe(0);
  });

  it("compte 5 étoiles (si je ne raid pas, je boude)", () => {
    expect(signupStars({ user, characterStars: { a: 5, b: 2 } })).toBe(5);
  });
});

describe("dotInfo", () => {
  const user = { characters: [{ id: "a" }, { id: "b" }] };

  it("rouge si non disponible", () => {
    expect(dotInfo(undefined).color).toBe("red");
    expect(dotInfo({ status: "ABSENT", user }).color).toBe("red");
  });

  it("regarde les étoiles du personnage demandé", () => {
    const signup = { status: "INSCRIT", user, characterStars: { a: 4, b: 0 } };
    expect(dotInfo(signup, "a")).toEqual({ color: "green", stars: 4 });
    expect(dotInfo(signup, "b")).toEqual({ color: "orange", stars: 0 });
    expect(dotInfo(signup, "zzz").color).toBe("red");
    expect(dotInfo(signup)).toEqual({ color: "green", stars: 4 });
  });
});

describe("compareAvailability", () => {
  it("place les moins disponibles en premier", () => {
    const moreRed = ["red", "red", "green"] as const;
    const oneRedOrange = ["red", "orange", "green"] as const;
    const oneRedGreen = ["red", "green", "green"] as const;
    const sorted = [oneRedGreen, moreRed, oneRedOrange].sort((x, y) => compareAvailability([...x], [...y]));
    expect(sorted).toEqual([moreRed, oneRedOrange, oneRedGreen]);
  });
});
