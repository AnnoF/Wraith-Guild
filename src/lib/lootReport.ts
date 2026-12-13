// Décode l'export "joueur" de l'addon RCLootCouncil (format AceSerializer :
// "^1^T…^^") et n'en garde que ce que le site affiche : le joueur et les
// objets reçus. Module pur, importable côté client comme serveur.

export interface LootItem {
  id: number;
  name: string;
}

export interface PlayerLoot {
  player: string;
  items: LootItem[];
}

export const MAX_LOOT_EXPORT_LENGTH = 500_000;

export function wowheadItemUrl(itemId: number): string {
  return `https://www.wowhead.com/forever/item=${itemId}`;
}

type Value = string | number | boolean | null | Table;
type Table = Map<string | number, Value>;

const MAX_DEPTH = 10;

// AceSerializer écrit les caractères de contrôle, l'espace, "^" et "~" sous
// la forme "~x".
function unescapeString(value: string): string {
  return value.replace(/~(.)/g, (_, c: string) => {
    if (c === "z") return "\x1e";
    if (c === "{") return "\x7f";
    if (c === "|") return "~";
    if (c === "}") return "^";
    return String.fromCharCode(c.charCodeAt(0) - 64);
  });
}

function deserialize(input: string): Value {
  // Les retours à la ligne ajoutés par un copier-coller sont ignorés (les
  // vrais espaces sont encodés "~`").
  const data = input.replace(/[\x00-\x20]/g, "");
  if (!data.startsWith("^1^") || !data.endsWith("^^")) throw new Error("format");

  const tokens = data.slice(3, -2).split("^");
  let position = 0;

  function read(depth: number): Value {
    const token = tokens[position++];
    if (token === undefined || depth > MAX_DEPTH) throw new Error("format");
    const rest = token.slice(1);
    switch (token[0]) {
      case "S":
        return unescapeString(rest);
      case "N":
        return Number(rest);
      case "F": {
        const exponent = tokens[position++];
        if (exponent?.[0] !== "f") throw new Error("format");
        return Number(rest) * 2 ** Number(exponent.slice(1));
      }
      case "B":
        return true;
      case "b":
        return false;
      case "Z":
        return null;
      case "T": {
        const table: Table = new Map();
        while (tokens[position] !== "t") {
          const key = read(depth + 1);
          if (typeof key !== "string" && typeof key !== "number") throw new Error("format");
          table.set(key, read(depth + 1));
        }
        position++;
        return table;
      }
      default:
        throw new Error("format");
    }
  }

  return read(0);
}

// Objets donnés sans vrai bénéficiaire (désenchantement, ou candidat qui n'a
// pas répondu à temps) : on ne les affiche pas sur le site.
function isHiddenResponse(response: Value | undefined): boolean {
  if (typeof response !== "string") return false;
  const text = response.trim().toLowerCase();
  return text === "disenchant" || text.includes("didn't respond on time");
}

const ITEM_LINK =/Hitem:(\d+)[^|]*\|h\[([^\]]+)\]/;

export function parseLootExport(input: string): PlayerLoot[] {
  const invalid = new Error("Export illisible : collez l'export RCLootCouncil complet, de ^1 à ^^.");
  if (input.length > MAX_LOOT_EXPORT_LENGTH) throw new Error("Export trop volumineux.");

  let root: Value;
  try {
    root = deserialize(input.trim());
  } catch {
    throw invalid;
  }
  if (!(root instanceof Map)) throw invalid;

  const report: PlayerLoot[] = [];
  for (const [player, entries] of root) {
    if (typeof player !== "string" || !(entries instanceof Map)) continue;

    const loots: (LootItem & { time: string })[] = [];
    for (const entry of entries.values()) {
      if (!(entry instanceof Map)) continue;
      const link = entry.get("lootWon");
      const match = typeof link === "string" ? ITEM_LINK.exec(link) : null;
      if (!match) continue;
      if (isHiddenResponse(entry.get("response"))) continue;
      loots.push({
        id: Number(match[1]),
        name: match[2],
        time: `${entry.get("date") ?? ""} ${entry.get("time") ?? ""}`
      });
    }
    if (loots.length === 0) continue;

    loots.sort((a, b) => a.time.localeCompare(b.time));
    report.push({ player, items: loots.map(({ id, name }) => ({ id, name })) });
  }
  if (report.length === 0) throw new Error("Aucun objet attribué dans cet export.");

  return report.sort((a, b) => a.player.localeCompare(b.player, "fr"));
}

// Complète un rapport avec un autre export de la même instance. Les exports
// peuvent se recouvrir (export cumulatif, ou recollé) : un objet n'est ajouté
// que si le nouvel export en attribue plus d'exemplaires au joueur que le
// rapport n'en contient déjà.
export function mergeLootReports(existing: PlayerLoot[] | null, added: PlayerLoot[]): PlayerLoot[] {
  const report = new Map(
    (existing ?? []).map(({ player, items }) => [normalizeName(player.split("-")[0]), { player, items: [...items] }])
  );
  for (const { player, items } of added) {
    const key = normalizeName(player.split("-")[0]);
    const current = report.get(key) ?? { player, items: [] };
    const alreadyThere = current.items.map((item) => item.id);
    for (const item of items) {
      const index = alreadyThere.indexOf(item.id);
      if (index === -1) current.items.push(item);
      else alreadyThere.splice(index, 1);
    }
    report.set(key, current);
  }
  return [...report.values()].sort((a, b) => a.player.localeCompare(b.player, "fr"));
}

export interface RaidLootSource {
  id: string;
  name: string;
  date: string;
  lootReport: PlayerLoot[];
}

export interface RaidLoot {
  raidId: string;
  raidName: string;
  date: string;
  items: LootItem[];
}

const normalizeName = (name: string) => name.trim().replace(/\s+/g, " ").toLocaleLowerCase("fr");

// Objets reçus par un personnage, raid par raid (dans l'ordre de `raids`).
// RCLootCouncil nomme les joueurs "Nom Nomsecondaire" (parfois suivi de
// "-Royaume") : la correspondance porte sur le nom complet, jamais sur le
// seul nom primaire, qui peut être partagé entre plusieurs joueurs.
export function characterLoot(
  character: { name: string; secondaryName: string | null },
  raids: RaidLootSource[]
): RaidLoot[] {
  const wanted = normalizeName(`${character.name} ${character.secondaryName ?? ""}`);
  return raids.flatMap((raid) => {
    const items = raid.lootReport
      .filter((entry) => normalizeName(entry.player.split("-")[0]) === wanted)
      .flatMap((entry) => entry.items);
    return items.length ? [{ raidId: raid.id, raidName: raid.name, date: raid.date, items }] : [];
  });
}
