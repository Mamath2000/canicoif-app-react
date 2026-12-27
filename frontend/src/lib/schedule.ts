import { addDays, minutesOf, parisDay, parisTime, timeOf, weekday } from './time';

// Opening hours shown by the agenda, and its step
export const OPENING = 8 * 60;
export const CLOSING = 19 * 60;
export const STEP = 15;
const DEFAULT_DURATION = 60;

export type Slot = { day: string; start: string; end: string };

// End of a new appointment starting at this time
export const defaultEnd = (start: string) => timeOf(Math.min(minutesOf(start) + DEFAULT_DURATION, CLOSING));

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
  if (minutesOf(start) < OPENING || minutesOf(end) > CLOSING) return "Les horaires de l'agenda vont de 8:00 à 19:00.";
  return minutesOf(end) > minutesOf(start) ? '' : 'La fin doit être après le début.';
}
