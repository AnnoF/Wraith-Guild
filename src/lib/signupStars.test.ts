import { describe, expect, it } from "vitest";
import { parseCharacterStars, signupStars } from "./signupStars";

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

  it("compte 5 étoiles (je ne joue pas, je boude)", () => {
    expect(signupStars({ user, characterStars: { a: 5, b: 2 } })).toBe(5);
  });
});
