import { mkdir, rm, writeFile } from "fs/promises";
import path from "path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readUploadedImage } from "./uploads";

const dir = path.join(process.cwd(), "public", "uploads", "test-lecture");

describe("readUploadedImage", () => {
  beforeAll(async () => {
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "a.webp"), "image");
    await writeFile(path.join(dir, "a.txt"), "texte");
  });
  afterAll(() => rm(dir, { recursive: true, force: true }));

  it("lit une image ajoutée après le démarrage", async () => {
    const image = await readUploadedImage(["test-lecture", "a.webp"]);
    expect(image?.type).toBe("image/webp");
    expect(image?.bytes.toString()).toBe("image");
  });

  it("refuse un fichier absent ou qui n'est pas une image", async () => {
    expect(await readUploadedImage(["test-lecture", "absent.png"])).toBeNull();
    expect(await readUploadedImage(["test-lecture", "a.txt"])).toBeNull();
  });

  it("refuse de sortir du dossier des uploads", async () => {
    expect(await readUploadedImage(["..", "vitrine", "rush-60.webp"])).toBeNull();
  });
});
