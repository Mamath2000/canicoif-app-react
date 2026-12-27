import { monthName, parisDay } from '../../lib/time';

export type Unit = 'year' | 'quarter' | 'month';
export const UNITS: readonly (readonly [Unit, string])[] = [['month', 'Mois'], ['quarter', 'Trimestre'], ['year', 'Année']];
const MONTHS: Record<Unit, number> = { year: 12, quarter: 3, month: 1 };

// Period: its first month, YYYY-MM
const split = (start: string) => start.split('-').map(Number);
export function periodStart(unit: Unit, day = parisDay()): string {
  const [year, month] = split(day);
  return `${year}-${String(Math.floor((month - 1) / MONTHS[unit]) * MONTHS[unit] + 1).padStart(2, '0')}`;
}
export const isUnit = (text: string | null): text is Unit => text !== null && Object.hasOwn(MONTHS, text);

// "2026", "T4 2026", "décembre 2026"
export function periodName(unit: Unit, start: string): string {
  const [year, month] = split(start);
  if (unit === 'year') return String(year);
  return unit === 'quarter' ? `T${(month + 2) / 3} ${year}` : monthName(`${start}-01`);
}
export const yearBefore = (start: string) => `${split(start)[0] - 1}${start.slice(4)}`;

// Periods to choose from, the latest first, back to the first appointment
export function periodsSince(unit: Unit, first: string, day = parisDay()): string[] {
  const periods: string[] = [];
  let [year, month] = split(periodStart(unit, day));
  for (const oldest = periodStart(unit, first); ;) {
    const start = `${year}-${String(month).padStart(2, '0')}`;
    if (start < oldest && periods.length) return periods;
    periods.push(start);
    month -= MONTHS[unit];
    if (month < 1) { month += 12; year -= 1; }
  }
}
