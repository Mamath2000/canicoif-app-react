import { addDays, minutesOf, parisDay, parisTime, shortTime, timeOf, weekday } from './time';

// Hours shown by the agenda (wider than those of the shop), and its step. The closing is not a limit: an appointment may
// end later, until DAY_END.
export const OPENING = 8 * 60;
export const CLOSING = 18 * 60;
export const DAY_END = 23 * 60 + 45;
export const STEP = 15;
const DEFAULT_DURATION = 60;

export type Slot = { day: string; start: string; end: string };

// End of a new appointment starting at this time: at the closing at the latest, unless it starts after it
export const defaultEnd = (start: string) => timeOf(Math.min(minutesOf(start) + DEFAULT_DURATION, minutesOf(start) < CLOSING ? CLOSING : DAY_END));

// Last hour shown by a week, in minutes: the closing, or later to show all of its appointments
export const shownUntil = (ends: string[]) => Math.max(CLOSING, ...ends.map((end) => Math.ceil(minutesOf(end) / 60) * 60));

// First day, from this one, when the shop is open
export const openDay = (day: string) => (weekday(day) > 5 ? addDays(day, 8 - weekday(day)) : day);

// Slot proposed for a new appointment on this day: the next quarter of an hour today, otherwise the opening
export function suggestedSlot(day: string, now = new Date()): Slot {
  const open = openDay(day);
  const next = Math.ceil((minutesOf(parisTime(now)) + 1) / STEP) * STEP;
  const start = timeOf(open === parisDay(now) && next > OPENING && next < CLOSING ? next : OPENING);
  return { day: open, start, end: defaultEnd(start) };
}

// Error text for a slot that the agenda could not show, or ''
export function slotError({ day, start, end }: Slot): string {
  if (!day || !start || !end) return 'Date et heures obligatoires.';
  if (weekday(day) > 5) return "L'agenda va du lundi au vendredi.";
  if (minutesOf(start) < OPENING) return `L'agenda commence à ${shortTime(timeOf(OPENING))}.`;
  return minutesOf(end) > minutesOf(start) ? '' : 'La fin doit être après le début.';
}
