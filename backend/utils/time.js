// Business time helpers: every business rule uses Europe/Paris, whatever the server time zone is.
const TIMEZONE = 'Europe/Paris';

const partsFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE, hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
});

// Paris wall clock of an instant: { year, month, day, hour, minute, second } (numbers)
function parisParts(date) {
  const out = {};
  for (const { type, value } of partsFormat.formatToParts(date)) {
    if (type !== 'literal') out[type] = Number(value);
  }
  return out;
}

// Offset of Paris from UTC at a given instant, in milliseconds
function parisOffset(date) {
  const p = parisParts(date);
  const wallClock = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return wallClock - Math.floor(date.getTime() / 1000) * 1000;
}

// Instant of a Paris wall clock time. Out-of-range values roll over (day 32 = 1st of next month).
function parisDate(year, month, day, hour = 0, minute = 0) {
  const wallClock = Date.UTC(year, month - 1, day, hour, minute);
  const guess = new Date(wallClock - parisOffset(new Date(wallClock)));
  // Second pass: the offset may differ between the guess and the first estimate, on DST change days
  return new Date(wallClock - parisOffset(guess));
}

const DAY_FORMAT = /^(\d{4})-(\d{2})-(\d{2})$/;

// Start (midnight, Paris) of a YYYY-MM-DD day; null if the text is not a real day
function parisDayStart(day) {
  const match = DAY_FORMAT.exec(day);
  if (!match) return null;
  const [year, month, dayOfMonth] = match.slice(1).map(Number);
  const check = new Date(Date.UTC(year, month - 1, dayOfMonth));
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== dayOfMonth) return null;
  return parisDate(year, month, dayOfMonth);
}

const pad = (number) => String(number).padStart(2, '0');

// YYYY-MM-DD day of an instant, in Paris
function dayOf(date) {
  const { year, month, day } = parisParts(date);
  return `${year}-${pad(month)}-${pad(day)}`;
}

// Calendar arithmetic on YYYY-MM-DD days
const utcDay = (day) => new Date(`${day}T00:00:00Z`);
function addDays(day, count) {
  const date = utcDay(day);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}
const weekday = (day) => utcDay(day).getUTCDay() || 7; // 1 = Monday

// Instant of "HH:MM", Paris time, on a YYYY-MM-DD day
const atTime = (day, time) => parisDate(...day.split('-').map(Number), ...time.split(':').map(Number));

// ISO week and ISO week-numbering year of a calendar day
function isoWeek(year, month, day) {
  const d = new Date(Date.UTC(year, month - 1, day));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7)); // Thursday of the same ISO week
  const isoYear = d.getUTCFullYear();
  const week = Math.ceil(((d - Date.UTC(isoYear, 0, 1)) / 86400000 + 1) / 7);
  return { isoYear, week };
}

// 52 or 53: 28 December is always in the last ISO week of its year
const isoWeeksInYear = (isoYear) => isoWeek(isoYear, 12, 28).week;

// Monday 00:00 (Paris) of week 1 of an ISO year: 4 January is always in week 1
function isoYearStart(isoYear) {
  const weekday = new Date(Date.UTC(isoYear, 0, 4)).getUTCDay() || 7;
  return parisDate(isoYear, 1, 4 - (weekday - 1));
}

module.exports = { dayOf, addDays, weekday, atTime, TIMEZONE, parisParts, parisDate, parisDayStart, isoWeek, isoWeeksInYear, isoYearStart };
