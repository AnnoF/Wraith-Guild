import { test, expect, prisma } from "../fixtures";
import { createUser } from "../helpers/db";

// Programme modifiable après publication : un Officier retire ou ajoute une
// instance dans une phase (voir /api/raids/[id]/runs).
test("un OFFICIER retire puis ajoute un raid dans une soirée publiée", async ({ page, signInAs }) => {
  const officer = await signInAs("OFFICIER");

  const raidDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const raid = await prisma.raid.create({
    data: {
      name: "Soirée Barrow Deeps",
      date: raidDate,
      endTime: new Date(raidDate.getTime() + 3 * 60 * 60 * 1000),
      status: "OUVERT",
      createdById: officer.id,
      phases: {
        create: [
          {
            order: 0,
            runs: {
              create: [
                { title: "Barrow Deeps", size: 10, order: 0 },
                { title: "Barrow Deeps", size: 10, order: 1 }
              ]
            }
          }
        ]
      }
    },
    include: { phases: { include: { runs: { orderBy: { order: "asc" } } } } }
  });
  const [, runB] = raid.phases[0].runs;

  const raider = await createUser("MEMBER", "E2E Member Programme");
  const character = await prisma.character.create({
    data: { name: "Replace", class: "CHASSEUR", spec: "Précision", userId: raider.id }
  });
  const signup = await prisma.raidSignup.create({
    data: { raidId: raid.id, userId: raider.id, status: "INSCRIT" }
  });
  await prisma.raidPlacement.create({
    data: { signupId: signup.id, runId: runB.id, slot: 0, characterId: character.id }
  });

  await page.goto(`/officier/raids/${raid.id}/composition`);
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Retirer ce raid" }).nth(1).click();
  await expect(page.getByText("Barrow Deeps 2")).toHaveCount(0);

  // Le joueur reste inscrit, seul son placement disparaît.
  expect(await prisma.raidPlacement.count({ where: { signupId: signup.id } })).toBe(0);
  expect((await prisma.raidSignup.findUniqueOrThrow({ where: { id: signup.id } })).status).toBe("INSCRIT");

  await page.getByRole("button", { name: "+ Ajouter un raid Barrow Deeps" }).click();
  await expect(page.getByText("Barrow Deeps 2").first()).toBeVisible();
  expect(await prisma.raidRun.count({ where: { phase: { raidId: raid.id } } })).toBe(2);
});
