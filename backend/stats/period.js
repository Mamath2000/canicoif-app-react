// Period of the statistics page, compared with the same period of the year before
const { dayOf, parisDate, parisParts } = require('../utils/time');

const MONTHS = { year: 12, quarter: 3, month: 1 };
const pad = (number) => String(number).padStart(2, '0');
const daysInMonth = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

// { unit: 'year' | 'quarter' | 'month', year, month, months, current, previous, until }, or null if invalid or in the future.
// current, previous: { start, end } instants, end excluded. until: last day counted when the period is not over; the
// previous one then stops at the same date, so that the two can be compared.
function parsePeriod({ period = 'year', start } = {}, now = new Date()) {
  const today = parisParts(now);
  const months = Object.hasOwn(MONTHS, period) ? MONTHS[period] : 0;
  const text = start ?? `${today.year}-${pad(Math.floor((today.month - 1) / (months || 1)) * months + 1)}`;
  const match = typeof text === 'string' && /^(20\d{2})-(0[1-9]|1[0-2])$/.exec(text);
  if (!months || !match) return null;
  const [year, month] = match.slice(1).map(Number);
  const range = (y) => ({ start: parisDate(y, month, 1), end: parisDate(y, month + months, 1) });
  const [current, previous] = [range(year), range(year - 1)];
  if ((month - 1) % months || current.start > now) return null;
  if (now >= current.end) return { unit: period, year, month, months, current, previous };
  return {
    unit: period, year, month, months, until: dayOf(now),
    current: { ...current, end: parisDate(year, today.month, today.day + 1) },
    // 29 February is compared with 28 February
    previous: { ...previous, end: parisDate(year - 1, today.month, Math.min(today.day, daysInMonth(year - 1, today.month)) + 1) },
  };
}

module.exports = { daysInMonth, parsePeriod };
