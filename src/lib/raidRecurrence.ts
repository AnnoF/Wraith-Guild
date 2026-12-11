// Récurrence hebdomadaire des raids : "même heure chaque semaine" s'entend à
// l'heure de Paris, quel que soit le fuseau du serveur (setDate() travaille,
// lui, dans le fuseau du serveur et décale d'1h au changement d'heure).

const DAY_MS = 24 * 60 * 60 * 1000;

const parisFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Paris",
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric"
});

// Écart (ms) entre l'heure affichée à Paris et UTC à un instant donné.
function parisOffset(instant: number): number {
  const parts: Partial<Record<Intl.DateTimeFormatPartTypes, number>> = {};
  for (const { type, value } of parisFormat.formatToParts(instant)) parts[type] = Number(value);
  const wallTime = Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!, parts.second!);
  // Le format s'arrête à la seconde : on ignore les millisecondes.
  return wallTime - Math.floor(instant / 1000) * 1000;
}

// Heure murale de Paris d'un instant, exprimée comme un timestamp UTC (à
// lire avec les getters getUTC*).
export function parisWallTime(instant: number): number {
  return instant + parisOffset(instant);
}

// Ajoute des semaines en conservant l'heure murale de Paris. Une heure qui
// n'existe pas (nuit du passage à l'été) est avancée d'une heure ; une heure
// qui existe deux fois (passage à l'hiver) désigne la première des deux.
export function addWeeksParisTime(date: Date, weeks: number): Date {
  if (weeks === 0) return new Date(date);

  const wallTime = date.getTime() + parisOffset(date.getTime()) + 7 * weeks * DAY_MS;
  // Les décalages en vigueur la veille et le lendemain encadrent un éventuel
  // changement d'heure.
  const offsetBefore = parisOffset(wallTime - DAY_MS);
  const offsetAfter = parisOffset(wallTime + DAY_MS);
  const matches = [wallTime - offsetBefore, wallTime - offsetAfter].filter(
    (instant) => instant + parisOffset(instant) === wallTime
  );
  return new Date(matches.length > 0 ? Math.min(...matches) : wallTime - offsetBefore);
}
