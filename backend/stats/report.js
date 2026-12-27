// Figures of the statistics page, computed by MongoDB in Paris time.
// "Client appointments" have an animal ; the others (break, supplier…) only count in the use of the agenda.
const Appointment = require('../models/Appointment');
const { TIMEZONE, isoWeeksInYear, isoYearStart, parisDate } = require('../utils/time');
const { daysInMonth } = require('./period');

const paris = (date) => ({ date, timezone: TIMEZONE });
const between = ({ start, end }) => ({ start: { $gte: start, $lt: end } });
const clientsBetween = (range) => ({ ...between(range), animalId: { $ne: null } });
const HAS_PRICE = { $gt: ['$tarif', 0] };
const SUMS = { count: { $sum: 1 }, revenue: { $sum: { $cond: [HAS_PRICE, '$tarif', 0] } } };

async function totals(range) {
  const [row] = await Appointment.aggregate([
    { $match: clientsBetween(range) },
    { $group: { _id: null, ...SUMS, priced: { $sum: { $cond: [HAS_PRICE, 1, 0] } } } },
  ]);
  const { count = 0, revenue = 0, priced = 0 } = row || {};
  return { count, revenue, average: priced ? revenue / priced : null, withoutPrice: count - priced };
}

// Clients whose first appointment, all animals together, is in each range
async function newClients(ranges) {
  const last = new Date(Math.max(...ranges.map((r) => r.end)));
  const counter = (range) => ({ $sum: { $cond: [{ $and: [{ $gte: ['$first', range.start] }, { $lt: ['$first', range.end] }] }, 1, 0] } });
  const [row] = await Appointment.aggregate([
    { $match: { start: { $lt: last }, animalId: { $ne: null } } },
    { $group: { _id: '$animalId', first: { $min: '$start' } } },
    { $lookup: { from: 'animals', localField: '_id', foreignField: '_id', pipeline: [{ $project: { clientId: 1 } }], as: 'animal' } },
    { $unwind: '$animal' },
    { $group: { _id: '$animal.clientId', first: { $min: '$first' } } },
    { $group: { _id: null, ...Object.fromEntries(ranges.map((range, i) => [`range${i}`, counter(range)])) } },
  ]);
  return ranges.map((_, i) => row?.[`range${i}`] || 0);
}

// Buckets of a range, whole, with the appointments already booked: Map of key -> { count, revenue }
async function perBucket(range, key) {
  const rows = await Appointment.aggregate([{ $match: clientsBetween(range) }, { $group: { _id: key, ...SUMS } }]);
  return new Map(rows.map(({ _id, count, revenue }) => [_id, { count, revenue }]));
}

async function compareBuckets(key, keys, current, previous) {
  const [now, before] = await Promise.all([perBucket(current, key), perBucket(previous, key)]);
  const none = { count: 0, revenue: 0 };
  return keys.map((k) => ({ key: k, current: now.get(k) || none, previous: before.get(k) || none }));
}

const series = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

async function activity({ unit, year, month, months }) {
  const whole = (y) => ({ start: parisDate(y, month, 1), end: parisDate(y, month + months, 1) });
  if (unit === 'month') {
    // Groups of 7 days from the 1st: as many of each weekday in both years, unlike the days one by one
    const last = Math.max(daysInMonth(year, month), daysInMonth(year - 1, month));
    const key = { $floor: { $divide: [{ $subtract: [{ $dayOfMonth: paris('$start') }, 1] }, 7] } };
    const rows = await compareBuckets(key, series(0, Math.ceil(last / 7) - 1), whole(year), whole(year - 1));
    return { days: rows.map((row) => ({ ...row, from: row.key * 7 + 1, to: Math.min(row.key * 7 + 7, last) })) };
  }
  const byMonth = compareBuckets({ $month: paris('$start') }, series(month, month + months - 1), whole(year), whole(year - 1));
  if (unit === 'quarter') return { months: await byMonth };
  // ISO years, made of whole weeks: 1 January 2027 belongs to week 53 of 2026
  const isoYear = (y) => ({ start: isoYearStart(y), end: isoYearStart(y + 1) });
  const weekCount = Math.max(isoWeeksInYear(year), isoWeeksInYear(year - 1));
  const byWeek = compareBuckets({ $isoWeek: paris('$start') }, series(1, weekCount), isoYear(year), isoYear(year - 1));
  return { months: await byMonth, weeks: await byWeek };
}

const SIZES = ['Moyen', 'Nain', 'Grand'];

// Share of each species, with the size for the dogs. Appointments of a deleted animal are left out.
async function breakdown(range) {
  const rows = await Appointment.aggregate([
    { $match: clientsBetween(range) },
    { $group: { _id: '$animalId', count: { $sum: 1 } } },
    { $lookup: { from: 'animals', localField: '_id', foreignField: '_id', pipeline: [{ $project: { espece: 1, taille: 1 } }], as: 'animal' } },
    { $unwind: '$animal' },
    { $group: { _id: { species: { $toLower: '$animal.espece' }, size: '$animal.taille' }, count: { $sum: '$count' } } },
  ]);
  const counts = new Map();
  for (const { _id: { species, size }, count } of rows) {
    const label = species === 'chien' ? `Chien, ${SIZES.includes(size) ? size.toLowerCase() : 'taille non renseignée'}` : species === 'chat' ? 'Chat' : 'NAC et autres';
    counts.set(label, (counts.get(label) || 0) + count);
  }
  return [...counts].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
}

const OPENING = 8;
const CLOSING = 19;

// Share of each hour that is taken, by day of the week: rows[Monday…Friday][8:00…18:00], in percent, null if never worked.
// Counted by quarters of an hour, so that two appointments at the same time count once. Only the days with at least one
// appointment count: the bank holidays and the closures would lower the figures.
async function agendaUse(range) {
  const minutes = { $add: [{ $multiply: [{ $hour: paris('$start') }, 60] }, { $minute: paris('$start') }] };
  const duration = { $dateDiff: { startDate: '$start', endDate: '$end', unit: 'minute' } };
  const rows = await Appointment.aggregate([
    { $match: between(range) },
    { $project: { day: { $dateToString: { ...paris('$start'), format: '%Y-%m-%d' } }, weekday: { $isoDayOfWeek: paris('$start') }, from: minutes, to: { $add: [minutes, duration] } } },
    { $match: { weekday: { $lte: 5 } } },
    { $project: { day: 1, weekday: 1, slot: { $range: [
      { $max: [OPENING * 4, { $toInt: { $floor: { $divide: ['$from', 15] } } }] },
      { $min: [CLOSING * 4, { $toInt: { $ceil: { $divide: ['$to', 15] } } }] },
    ] } } },
    { $unwind: '$slot' },
    { $group: { _id: { day: '$day', weekday: '$weekday', slot: '$slot' } } },
    { $group: { _id: { weekday: '$_id.weekday', hour: { $toInt: { $floor: { $divide: ['$_id.slot', 4] } } } }, slots: { $sum: 1 }, days: { $addToSet: '$_id.day' } } },
    { $group: { _id: '$_id.weekday', hours: { $push: { hour: '$_id.hour', slots: '$slots' } }, days: { $push: '$days' } } },
    { $project: { hours: 1, days: { $size: { $reduce: { input: '$days', initialValue: [], in: { $setUnion: ['$$value', '$$this'] } } } } } },
  ]);
  const byWeekday = new Map(rows.map((r) => [r._id, r]));
  return series(1, 5).map((weekday) => {
    const row = byWeekday.get(weekday);
    if (!row) return series(OPENING, CLOSING - 1).map(() => null);
    const slots = new Map(row.hours.map((h) => [h.hour, h.slots]));
    return series(OPENING, CLOSING - 1).map((hour) => Math.round(((slots.get(hour) || 0) / (row.days * 4)) * 100));
  });
}

async function report(period) {
  const [current, previous, [newNow, newBefore], activityRows, split, use, first] = await Promise.all([
    totals(period.current), totals(period.previous), newClients([period.current, period.previous]),
    activity(period), breakdown(period.current), agendaUse(period.current),
    Appointment.findOne().sort({ start: 1 }).select('start').lean(),
  ]);
  return {
    until: period.until, current: { ...current, newClients: newNow }, previous: { ...previous, newClients: newBefore },
    activity: activityRows, breakdown: split, agendaUse: use, firstAppointment: first?.start,
  };
}

module.exports = { report };
