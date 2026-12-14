// Raid séparé en plusieurs soirées : une seule inscription et une seule
// composition, jouées sur plusieurs créneaux d'une même semaine d'ID (du
// reset du mercredi 3h au suivant). Module pur, importable côté client.
//
// En base, `Raid.sessions` liste toutes les soirées (première comprise) ;
// `Raid.date` est le début de la première et `Raid.endTime` la fin de la
// dernière. null = raid sur une seule soirée.
import { addWeeksParisTime } from "./raidRecurrence";
import { getWowWeekRange } from "./wowWeek";

export const MAX_SESSIONS = 7;

export interface RaidSession {
  start: string; // ISO
  end: string; // ISO
}

// Les soirées d'un raid, qu'il soit séparé ou non.
export function raidSessions(raid: { date: Date | string; endTime: Date | string; sessions?: unknown }): RaidSession[] {
  const stored = raid.sessions;
  if (Array.isArray(stored) && stored.length > 1) return stored as RaidSession[];
  return [{ start: new Date(raid.date).toISOString(), end: new Date(raid.endTime).toISOString() }];
}

// Message d'erreur, ou null si les soirées (dans l'ordre, première comprise)
// sont valides : chacune finit après avoir commencé, elles se suivent sans se
// chevaucher et tiennent toutes dans la semaine d'ID de la première.
export function sessionsError(sessions: { start: Date | string; end: Date | string }[]): string | null {
  if (sessions.length > MAX_SESSIONS) return `Un raid ne peut pas dépasser ${MAX_SESSIONS} soirées.`;

  const times = sessions.map((s) => ({ start: new Date(s.start).getTime(), end: new Date(s.end).getTime() }));
  if (times.some((t) => Number.isNaN(t.start) || Number.isNaN(t.end))) {
    return "Chaque soirée doit avoir un début et une fin.";
  }
  if (times.some((t) => t.end <= t.start)) return "Chaque soirée doit finir après avoir commencé.";
  if (times.some((t, i) => i > 0 && t.start < times[i - 1].end)) {
    return "Chaque soirée doit commencer après la fin de la précédente.";
  }

  const weekEnd = getWowWeekRange(sessions[0].start).end.getTime();
  if (times.some((t) => t.end > weekEnd)) {
    return "Toutes les soirées doivent tenir dans la même semaine d'ID (du mercredi au mardi).";
  }
  return null;
}

// Mêmes soirées, `weeks` semaines plus tard (raid récurrent).
export function shiftSessions(sessions: RaidSession[], weeks: number): RaidSession[] {
  const shift = (iso: string) => addWeeksParisTime(new Date(iso), weeks).toISOString();
  return sessions.map((s) => ({ start: shift(s.start), end: shift(s.end) }));
}

// « mercredi 16 décembre, 20:30 – 00:00 », dans le fuseau du lecteur.
export function sessionLabel(session: RaidSession, timeZone?: string): string {
  const start = new Date(session.start);
  const time = (d: Date) => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone });
  const day = start.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone });
  return `${day}, ${time(start)} – ${time(new Date(session.end))}`;
}
