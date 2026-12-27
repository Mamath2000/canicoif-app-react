// Dates of the shop: always Paris time, whatever the time zone of the device.
// Day: 'YYYY-MM-DD'. Time: 'HH:MM'. Instants travel as ISO strings.
const TIMEZONE = 'Europe/Paris';

const partsFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE, hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
});

function parts(instant: Date | string) {
  const out: Record<string, string> = {};
  for (const { type, value } of partsFormat.formatToParts(new Date(instant))) out[type] = value;
  return out;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function parisDay(instant: Date | string = new Date()): string {
  const p = parts(instant);
  return `${p.year}-${p.month}-${p.day}`;
}

export function parisTime(instant: Date | string = new Date()): string {
  const p = parts(instant);
  return `${p.hour}:${p.minute}`;
}

function offset(ms: number): number {
  const p = parts(new Date(ms));
  return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`) - Math.floor(ms / 1000) * 1000;
}

// Instant of a Paris wall clock time
export function toInstant(day: string, time: string): Date {
  const wall = Date.parse(`${day}T${time}:00Z`);
  const guess = wall - offset(wall);
  // Second pass: the offset may differ between the two estimates, on the days the clocks change
  return new Date(wall - offset(guess));
}

// Calendar arithmetic on days, independent of time zones
const utc = (day: string) => new Date(`${day}T00:00:00Z`);
const fromUtc = (date: Date) => date.toISOString().slice(0, 10);

export function addDays(day: string, count: number): string {
  const date = utc(day);
  date.setUTCDate(date.getUTCDate() + count);
  return fromUtc(date);
}

export function addMonths(day: string, count: number): string {
  const date = utc(day);
  return fromUtc(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + count, 1)));
}

// 1 = Monday … 7 = Sunday
export const weekday = (day: string) => utc(day).getUTCDay() || 7;
export const mondayOf = (day: string) => addDays(day, 1 - weekday(day));
export const isDay = (text: string | null | undefined): text is string => /^\d{4}-\d{2}-\d{2}$/.test(text || '') && !Number.isNaN(utc(text!).getTime()) && fromUtc(utc(text!)) === text;

export const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const timeOf = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

// react-big-calendar works with the time zone of the device: it is given dates whose local clock shows Paris time
export function toCalendarDate(instant: Date | string): Date {
  const p = parts(instant);
  return new Date(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute));
}
export function fromCalendarDate(date: Date): { day: string; time: string } {
  return { day: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`, time: `${pad(date.getHours())}:${pad(date.getMinutes())}` };
}

const format = (day: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...options }).format(utc(day));
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const shortDate = (day: string) => day.split('-').reverse().join('/');
export const longDate = (day: string) => format(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const dayName = (day: string) => format(day, { weekday: 'long' });
export const shortDayName = (day: string) => format(day, { weekday: 'short' });
export const monthName = (day: string) => format(day, { month: 'long', year: 'numeric' });
export const dayNumber = (day: string) => Number(day.slice(8));
// "8:30": hours without a leading zero, as on the agenda
export const shortTime = (time: string) => time.replace(/^0/, '');

export const formatInstant = (instant: string) => `${shortDate(parisDay(instant))} ${shortTime(parisTime(instant))}`;

// "hier à 15:00", "aujourd'hui à 14:30", "19/10/2026 à 15:00"
export function relativeInstant(instant: string, today = parisDay()): string {
  const day = parisDay(instant);
  const names: Record<string, string> = { [today]: "aujourd'hui", [addDays(today, -1)]: 'hier', [addDays(today, 1)]: 'demain' };
  return `${names[day] || shortDate(day)} à ${shortTime(parisTime(instant))}`;
}

// "4 au 8 janvier 2027", "28 décembre 2026 au 1 janvier 2027"
export function weekTitle(monday: string): string {
  const friday = addDays(monday, 4);
  const sameMonth = monday.slice(0, 7) === friday.slice(0, 7);
  const sameYear = monday.slice(0, 4) === friday.slice(0, 4);
  const start = format(monday, { day: 'numeric', ...(sameMonth ? {} : { month: 'long' }), ...(sameYear ? {} : { year: 'numeric' }) });
  return `${start} au ${format(friday, { day: 'numeric', month: 'long', year: 'numeric' })}`;
}

// "1 h 30", "45 min"
export function durationText(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${pad(rest)}` : `${hours} h`;
}
