// La semaine WoW commence au reset hebdomadaire des ID de raid, le mercredi
// à 3h (heure de Paris), et se termine le mercredi suivant juste avant 3h.
// Utilisé pour le verrou "un personnage ne peut pas faire le même raid deux
// fois dans la semaine". Calculé à l'heure de Paris quel que soit le fuseau
// du serveur.
import { addWeeksParisTime, parisWallTime } from "./raidRecurrence";

const RESET_DAY = 3; // mercredi (0 = dimanche)
const RESET_HOUR = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

export function getWowWeekRange(date: Date | string): { start: Date; end: Date } {
  // On recule de RESET_HOUR heures : un mercredi à 2h compte encore comme mardi.
  const shifted = new Date(parisWallTime(new Date(date).getTime()) - RESET_HOUR * 60 * 60 * 1000);
  const daysSinceReset = (shifted.getUTCDay() - RESET_DAY + 7) % 7;
  const resetWallTime =
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate(), RESET_HOUR) - daysSinceReset * DAY_MS;
  // Le changement d'heure tombe un dimanche : le décalage lu à l'instant
  // "approché" est toujours celui du mercredi 3h.
  const start = new Date(resetWallTime - (parisWallTime(resetWallTime) - resetWallTime));
  const end = new Date(addWeeksParisTime(start, 1).getTime() - 1);
  return { start, end };
}
