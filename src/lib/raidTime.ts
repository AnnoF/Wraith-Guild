// Horaires de raid pour des joueurs répartis sur plusieurs fuseaux.

const PARIS = "Europe/Paris";

// Horodatage dynamique Discord : chaque lecteur voit la date et l'heure dans
// son propre fuseau (« vendredi 11 décembre 2026 21:00 »).
export function discordTimestamp(date: Date | string): string {
  return `<t:${Math.floor(new Date(date).getTime() / 1000)}:F>`;
}

// Date limite suivie du temps restant, que Discord calcule et tient à jour
// chez chaque lecteur (« … 17:00 (dans 5 heures) »).
export function discordDeadline(date: Date | string): string {
  const seconds = Math.floor(new Date(date).getTime() / 1000);
  return `${discordTimestamp(date)} (<t:${seconds}:R>)`;
}

// Temps restant avant une échéance, pour le site (« 2 jours et 3 h »,
// « 5 h 12 min »), ou null une fois l'échéance passée.
export function timeRemaining(date: Date | string, now: Date = new Date()): string | null {
  const diff = new Date(date).getTime() - now.getTime();
  if (diff <= 0) return null;

  const total = Math.floor(diff / 60000);
  const days = Math.floor(total / (60 * 24));
  const hours = Math.floor((total % (60 * 24)) / 60);
  const minutes = total % 60;

  if (days >= 1) return `${days} jour${days > 1 ? "s" : ""}${hours ? ` et ${hours} h` : ""}`;
  if (hours >= 1) return `${hours} h${minutes ? ` ${minutes} min` : ""}`;
  return minutes ? `${minutes} min` : "moins d'une minute";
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
