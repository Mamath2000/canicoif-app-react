// Clients to call back: later than their usual rhythm, with nothing booked
const Appointment = require('../models/Appointment');
const { TIMEZONE, dayOf } = require('../utils/time');

const MIN_VISITS = 3;
const LATE_RATIO = 0.25;
const LATE_DAYS = 14;
// Beyond, the client has left: calling back is no longer a reminder
const MAX_ABSENCE_DAYS = 730;

const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400_000);

// Usual number of days between two visits: median, so that a long absence does not weigh
function usualInterval(days) {
  const gaps = days.slice(1).map((day, i) => daysBetween(days[i], day)).sort((a, b) => a - b);
  const middle = Math.floor(gaps.length / 2);
  return gaps.length % 2 ? gaps[middle] : (gaps[middle - 1] + gaps[middle]) / 2;
}

// Sorted by delay. The rhythm is that of each animal ; a client appears once, for the animal that is the latest.
async function lapsedClients(now = new Date()) {
  const today = dayOf(now);
  const day = { $dateToString: { date: '$start', timezone: TIMEZONE, format: '%Y-%m-%d' } };
  const animals = await Appointment.aggregate([
    { $match: { animalId: { $ne: null } } },
    { $group: { _id: '$animalId', days: { $addToSet: day }, last: { $max: '$start' } } },
    { $lookup: { from: 'animals', localField: '_id', foreignField: '_id', pipeline: [{ $project: { nom: 1, clientId: 1, decede: 1 } }], as: 'animal' } },
    { $unwind: '$animal' },
    // Nothing booked, for any animal of the client
    { $group: { _id: '$animal.clientId', last: { $max: '$last' }, animals: { $push: { name: '$animal.nom', deceased: '$animal.decede', days: '$days' } } } },
    { $match: { last: { $lte: now } } },
    { $lookup: { from: 'clients', localField: '_id', foreignField: '_id', pipeline: [{ $project: { nom: 1, prenom: 1, mobile: 1, tel: 1, archive: 1 } }], as: 'client' } },
    { $unwind: '$client' },
    { $match: { 'client.archive': { $ne: true } } },
  ]);
  const rows = [];
  for (const { client, animals: list } of animals) {
    const late = list.filter((a) => !a.deceased && a.days.length >= MIN_VISITS).map(({ name, days }) => {
      const sorted = [...days].sort();
      const lastVisit = sorted.at(-1);
      const rhythm = usualInterval(sorted);
      const absence = daysBetween(lastVisit, today);
      return { animal: name, lastVisit, rhythm: Math.round(rhythm), delay: Math.round(absence - rhythm), absence };
    }).filter(({ rhythm, delay, absence }) => delay >= Math.max(LATE_DAYS, rhythm * LATE_RATIO) && absence <= MAX_ABSENCE_DAYS);
    if (!late.length) continue;
    const { absence, ...latest } = late.sort((a, b) => b.delay - a.delay)[0];
    rows.push({ client: { _id: client._id, nom: client.nom, prenom: client.prenom, mobile: client.mobile, tel: client.tel }, ...latest });
  }
  return rows.sort((a, b) => b.delay - a.delay);
}

module.exports = { lapsedClients, usualInterval };
