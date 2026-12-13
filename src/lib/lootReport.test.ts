import { describe, expect, it } from "vitest";
import { characterLoot, mergeLootReports, parseLootExport, wowheadItemUrl } from "./lootReport";

// Extrait raccourci d'un export réel (RCLootCouncil, WoW Forever).
const entry = (time: string, id: number, name: string) =>
  `^T^Sdate^S2026/12/10^Stime^S${time}^Scolor^T^N1^N0^N2^N0.5^t^StierToken^B^SisAwardReason^b` +
  `^SlootWon^S|cnIQ4:|Hitem:${id}::::::::60:1484:::::::::|h[${name}]|h|r^t`;

const sample =
  "^1^T" +
  `^SZento~\`Cheeseshield^T^N1${entry("21:13:00", 279032, "Corrupted~`Helm~`of~`the~`Sentinel")}^t` +
  `^SMazu~\`Noir^T^N1${entry("21:16:00", 18422, "Head~`of~`Onyxia")}^N2${entry("21:12:00", 228162, "Deceit")}^t` +
  "^t^^";

describe("parseLootExport", () => {
  it("regroupe les objets par joueur, joueurs triés et objets par heure", () => {
    expect(parseLootExport(sample)).toEqual([
      {
        player: "Mazu Noir",
        items: [
          { id: 228162, name: "Deceit" },
          { id: 18422, name: "Head of Onyxia" }
        ]
      },
      { player: "Zento Cheeseshield", items: [{ id: 279032, name: "Corrupted Helm of the Sentinel" }] }
    ]);
  });

  it("tolère les retours à la ligne d'un copier-coller", () => {
    expect(parseLootExport(`\n${sample.replace("^SlootWon", "\r\n^SlootWon")}\n`)).toHaveLength(2);
  });

  it("ignore les objets désenchantés ou sans réponse à temps", () => {
    const withResponse = (response: string, id: number) =>
      entry("21:20:00", id, "X").replace("^SlootWon", `^Sresponse^S${response}^SlootWon`);
    const input =
      "^1^T" +
      `^SAlpha~\`Beta^T^N1${withResponse("Disenchant", 1)}^N2${withResponse("Candidate~`didn't~`respond~`on~`time", 2)}^N3${withResponse("Need", 3)}^t` +
      `^SDe~\`Nchant^T^N1${withResponse("Disenchant", 4)}^t` +
      "^t^^";
    expect(parseLootExport(input)).toEqual([{ player: "Alpha Beta", items: [{ id: 3, name: "X" }] }]);
  });

  it("refuse un texte qui n'est pas un export", () => {
    expect(() => parseLootExport("bonjour")).toThrow("Export illisible");
    expect(() => parseLootExport(sample.slice(0, 80))).toThrow("Export illisible");
    expect(() => parseLootExport("^1^T^N1^^")).toThrow("Export illisible");
  });

  it("refuse un export sans aucun objet", () => {
    expect(() => parseLootExport("^1^T^t^^")).toThrow("Aucun objet");
  });
});

describe("mergeLootReports", () => {
  const spike = { id: 1, name: "Spike" };
  const boots = { id: 2, name: "Boots" };
  const thread = { id: 3, name: "Thread" };
  const existing = [
    { player: "Polecat Wraith", items: [spike] },
    { player: "Zeq Ter", items: [thread] }
  ];

  it("ajoute les nouveaux objets sans toucher aux anciens", () => {
    expect(
      mergeLootReports(existing, [
        { player: "Polecat Wraith", items: [boots] },
        { player: "Ekong San", items: [spike] }
      ])
    ).toEqual([
      { player: "Ekong San", items: [spike] },
      { player: "Polecat Wraith", items: [spike, boots] },
      { player: "Zeq Ter", items: [thread] }
    ]);
  });

  it("ne duplique rien quand un export est recollé ou cumulatif", () => {
    expect(mergeLootReports(existing, existing)).toEqual(existing);
    expect(mergeLootReports(existing, [{ player: "polecat wraith-Realm", items: [spike, boots] }])[0]).toEqual({
      player: "Polecat Wraith",
      items: [spike, boots]
    });
  });

  it("garde un second exemplaire du même objet présent dans le nouvel export", () => {
    expect(mergeLootReports(existing, [{ player: "Zeq Ter", items: [thread, thread] }])[1].items).toEqual([
      thread,
      thread
    ]);
  });

  it("part d'un rapport vide", () => {
    expect(mergeLootReports(null, existing)).toEqual(existing);
  });
});

describe("wowheadItemUrl", () => {
  it("pointe vers la section WoW Forever", () => {
    expect(wowheadItemUrl(279032)).toBe("https://www.wowhead.com/forever/item=279032");
  });
});

describe("characterLoot", () => {
  const raids = [
    { id: "r1", name: "Mardi", date: "2026-12-10", lootReport: parseLootExport(sample) }
  ];

  it("rattache le butin par le nom complet, sans tenir compte de la casse", () => {
    expect(characterLoot({ name: "zento", secondaryName: "Cheeseshield" }, raids)).toEqual([
      {
        raidId: "r1",
        raidName: "Mardi",
        date: "2026-12-10",
        items: [{ id: 279032, name: "Corrupted Helm of the Sentinel" }]
      }
    ]);
  });

  it("ignore le royaume", () => {
    const withRealm = [{ ...raids[0], lootReport: [{ player: "Zento-Realm", items: [{ id: 1, name: "A" }] }] }];
    expect(characterLoot({ name: "Zento", secondaryName: null }, withRealm)).toHaveLength(1);
  });

  it("ne rattache pas sur le seul nom primaire", () => {
    expect(characterLoot({ name: "Zento", secondaryName: null }, raids)).toEqual([]);
  });
});
