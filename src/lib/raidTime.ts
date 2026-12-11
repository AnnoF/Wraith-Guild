// Horaires de raid pour des joueurs répartis sur plusieurs fuseaux.

const PARIS = "Europe/Paris";

// Horodatage dynamique Discord : chaque lecteur voit la date et l'heure dans
// son propre fuseau (« vendredi 11 décembre 2026 21:00 »).
export function discordTimestamp(date: Date | string): string {
  return `<t:${Math.floor(new Date(date).getTime() / 1000)}:F>`;
}

// Heure de Paris à afficher à côté de l'heure locale, ou null quand le
// lecteur voit déjà la même chose. Le jour est précisé s'il diffère.
// `timeZone` ne sert qu'aux tests : par défaut, le fuseau du navigateur.
export function parisHint(date: Date | string, timeZone?: string): string | null {
  const value = new Date(date);
  const day = (tz?: string) => value.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: tz });
  const time = (tz?: string) => value.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: tz });

  const sameDay = day(timeZone) === day(PARIS);
  if (sameDay && time(timeZone) === time(PARIS)) return null;
  return `${sameDay ? "" : `${day(PARIS)} `}${time(PARIS)} à Paris`;
}
