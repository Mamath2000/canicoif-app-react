const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { startApp, PASSWORD } = require('./helpers');
const { hashPassword } = require('../utils/password');
const { parisDate } = require('../utils/time');
const { parsePeriod } = require('../stats/period');
const { report } = require('../stats/report');
const { lapsedClients, usualInterval } = require('../stats/lapsed');
const User = require('../models/User');
const Client = require('../models/Client');
const Animal = require('../models/Animal');
const Appointment = require('../models/Appointment');
const GlobalSettings = require('../models/GlobalSettings');

let api, admin, marie;
before(async () => {
  api = await startApp('stats');
  await User.create({ username: 'patron', passwordHash: await hashPassword(PASSWORD), role: 'admin' });
  await User.create({ username: 'marie', passwordHash: await hashPassword(PASSWORD) });
  admin = (await api.login('patron')).session;
  marie = (await api.login('marie')).session;
});
after(() => api.stop());
beforeEach(() => Promise.all([Client, Animal, Appointment, GlobalSettings].map((m) => m.deleteMany({}))));

const at = (day, hour = 10, minute = 0) => parisDate(...day.split('-').map(Number), hour, minute);
async function animal({ nom = 'Rex', espece = 'chien', taille = 'Moyen', decede, clientId, ...client } = {}) {
  const owner = clientId || (await Client.create({ nom: 'Dupont', ...client }))._id;
  return Animal.create({ nom, espece, taille, decede, clientId: owner });
}
const visit = (pet, start, { tarif = 40, minutes = 60 } = {}) => Appointment.create({ animalId: pet?._id, title: 'x', start, end: new Date(start.getTime() + minutes * 60_000), ...(tarif !== null && { tarif }) });
const reportAt = (query, now) => report(parsePeriod(query, now));
const NOW = at('2026-12-27', 12);

test('période : en cours arrêtée à aujourd\'hui, comparée à la même date un an avant', () => {
  const year = parsePeriod({}, NOW);
  assert.deepEqual([year.year, year.until, year.current.end, year.previous.end], [2026, '2026-12-27', at('2026-12-28', 0), at('2025-12-28', 0)]);
  const past = parsePeriod({ period: 'quarter', start: '2026-04' }, NOW);
  assert.deepEqual([past.until, past.current.end, past.previous.start], [undefined, at('2026-07-01', 0), at('2025-04-01', 0)]);
  // Leap year: 29 February against 28 February
  assert.deepEqual(parsePeriod({ period: 'month' }, at('2028-02-29')).previous.end, at('2027-03-01', 0));
  // Last evening of the year in Paris, whatever the time zone of the server
  assert.equal(parsePeriod({}, new Date('2026-12-31T23:30:00Z')).year, 2027);
  for (const query of [{ period: 'week' }, { period: 'constructor' }, { start: '2027-01' }, { start: '2026-02' }, { period: 'quarter', start: '2026-02' }, { start: '2026-13' }, { start: ['2026-01'] }, { start: '1999-01' }]) {
    assert.equal(parsePeriod(query, NOW), null, JSON.stringify(query));
  }
});

test('chiffres clés : RDV libres exclus, tarif manquant signalé, nouveaux clients', async () => {
  const rex = await animal();
  const mina = await animal({ nom: 'Mina' });
  await visit(rex, at('2025-03-02'), { tarif: 30 });
  await visit(rex, at('2025-12-30'), { tarif: 99 }); // after 27 December: not in the comparison
  await visit(rex, at('2026-03-02'), { tarif: 40 });
  await visit(rex, at('2026-04-02'), { tarif: null });
  await visit(mina, at('2026-05-04'), { tarif: 52.5 });
  await visit(await animal({ nom: 'Oslo', clientId: rex.clientId }), at('2026-06-01'), { tarif: 0 });
  await visit(null, at('2026-05-05'), { tarif: 500 });
  await visit(mina, at('2026-12-29')); // booked, not done yet
  const { current, previous } = await reportAt({}, NOW);
  assert.deepEqual(current, { count: 4, revenue: 92.5, average: 46.25, withoutPrice: 2, newClients: 1 });
  assert.deepEqual(previous, { count: 1, revenue: 30, average: 30, withoutPrice: 0, newClients: 1 });
  assert.deepEqual((await reportAt({ start: '2024-01' }, NOW)).current, { count: 0, revenue: 0, average: null, withoutPrice: 0, newClients: 0 });
});

test('activité : mois à l\'heure de Paris, semaine 53, année ISO', async () => {
  const rex = await animal();
  await visit(rex, at('2025-12-29')); // week 1 of 2026
  await visit(rex, at('2026-12-29')); // week 53 of 2026
  await visit(rex, new Date('2026-12-31T23:30:00Z')); // 1 January 2027 in Paris, week 53 of 2026
  await visit(rex, at('2027-01-04')); // week 1 of 2027
  await visit(null, at('2026-12-29'));
  const now = at('2027-02-01');
  const { activity: y2026 } = await reportAt({ start: '2026-01' }, now);
  const { activity: y2027 } = await reportAt({}, now);
  assert.equal(y2026.weeks.length, 53);
  assert.deepEqual([y2026.weeks[0].current.count, y2026.weeks[52].current.count], [1, 2]);
  assert.deepEqual([y2027.weeks[0].current.count, y2027.weeks[52].previous.count], [1, 2]);
  assert.deepEqual([y2026.months[11].current, y2027.months[0].current.count, y2027.months[11].previous.count], [{ count: 1, revenue: 40 }, 2, 1]);
  assert.equal((await reportAt({ start: '2025-01' }, now)).activity.weeks.length, 52);
});

test('activité : trimestre par mois, mois par tranches de 7 jours', async () => {
  const rex = await animal();
  await visit(rex, at('2026-03-29', 9)); // first day of summer time
  await visit(rex, at('2026-03-07'));
  await visit(rex, at('2025-03-08'));
  const quarter = (await reportAt({ period: 'quarter', start: '2026-01' }, NOW)).activity;
  assert.deepEqual(quarter.months.map((m) => [m.key, m.current.count, m.previous.count]), [[1, 0, 0], [2, 0, 0], [3, 2, 1]]);
  assert.equal(quarter.weeks, undefined);
  const { days } = (await reportAt({ period: 'month', start: '2026-03' }, NOW)).activity;
  assert.deepEqual(days.map((d) => [d.from, d.to, d.current.count, d.previous.count]), [[1, 7, 1, 0], [8, 14, 0, 1], [15, 21, 0, 0], [22, 28, 0, 0], [29, 31, 1, 0]]);
  assert.equal((await reportAt({ period: 'month', start: '2026-02' }, NOW)).activity.days.length, 4);
});

test('répartition par espèce et taille', async () => {
  const [medium, unknown, cat, rabbit] = [await animal(), await animal({ taille: '' }), await animal({ espece: 'chat' }), await animal({ espece: 'nac' })];
  for (const pet of [medium, medium, medium, unknown, unknown, cat, rabbit]) await visit(pet, at('2026-05-04'));
  await visit(await animal({ espece: 'autre' }), at('2026-05-04'));
  await visit({ _id: new mongoose.Types.ObjectId() }, at('2026-05-04')); // deleted animal
  const { breakdown } = await reportAt({}, NOW);
  assert.deepEqual(breakdown.map((b) => [b.label, b.count]).sort(), [['Chat', 1], ['Chien, moyen', 3], ['Chien, taille non renseignée', 2], ['NAC et autres', 2]]);
});

test('remplissage : RDV libres comptés, chevauchements une seule fois, jours sans RDV ignorés', async () => {
  const rex = await animal();
  await visit(rex, at('2026-05-04', 9), { minutes: 60 }); // Monday
  await visit(rex, at('2026-05-04', 9, 30), { minutes: 60 }); // overlaps
  await visit(null, at('2026-05-11', 12), { minutes: 90 }); // next Monday: break
  await visit(rex, at('2026-05-08', 18, 30), { minutes: 60 }); // Friday, ends after the closing
  await visit(rex, at('2026-05-09', 10)); // Saturday: not on the agenda
  const { agendaUse } = await reportAt({}, NOW);
  const [monday, tuesday, , , friday] = agendaUse;
  assert.deepEqual(monday, [0, 50, 25, 0, 50, 25, 0, 0, 0, 0, 0]);
  assert.deepEqual(tuesday, Array(11).fill(null));
  assert.deepEqual([friday.length, friday[10]], [11, 50]);
});

test('clients à relancer : rythme médian, seuils, exclusions', async () => {
  assert.equal(usualInterval(['2026-01-01', '2026-02-01', '2026-02-11', '2026-02-21']), 10);
  assert.equal(usualInterval(['2026-01-01', '2026-01-11', '2026-01-31']), 15);

  // Visits every "step" days, the last one "since" days ago
  const history = async (pet, step, since, count = 4) => {
    const today = Date.UTC(2026, 11, 27);
    for (let i = 0; i < count; i += 1) await visit(pet, at(new Date(today - (since + i * step) * 86400_000).toISOString().slice(0, 10)));
  };
  const late = await animal({ nom: 'Bulle', mobile: '+33639980001' });
  await history(late, 56, 140);
  await history(await animal({ nom: 'Juste à temps' }), 56, 56 + 13); // less than two weeks
  await history(await animal({ nom: 'Deux semaines' }), 28, 28 + 14);
  await history(await animal({ nom: 'Moins de 25 %' }), 80, 80 + 19);
  await history(await animal({ nom: 'Deux visites' }), 30, 100, 2);
  await history(await animal({ nom: 'Décédé', decede: true }), 30, 100);
  await history(await animal({ nom: 'Archivé', archive: true }), 30, 100);
  await history(await animal({ nom: 'Parti' }), 30, 800);
  const booked = await animal({ nom: 'Déjà pris' });
  await history(booked, 30, 100);
  await visit(await animal({ nom: 'Autre animal', clientId: booked.clientId }), at('2027-01-05'));
  // Two late animals: the client appears once, with the latest
  await history(await animal({ nom: 'Second', clientId: late.clientId }), 28, 60);

  const rows = await lapsedClients(NOW);
  assert.deepEqual(rows.map((r) => [r.animal, r.lastVisit, r.rhythm, r.delay]), [['Bulle', '2026-08-09', 56, 84], ['Deux semaines', '2026-11-15', 28, 14]]);
  assert.equal(rows[0].client.mobile, '+33639980001');
});

test('accès par compte : ancien réglage repris, puis choix de l\'admin, API bloquée', async () => {
  const get = (as, path = '/api/stats') => api.call('GET', path, { as });
  assert.equal((await get()).status, 401);
  assert.equal((await get(marie)).status, 403);
  assert.equal((await get(marie, '/api/stats/lapsed')).status, 403);
  await GlobalSettings.create({ showStatsFlag: true });
  assert.equal((await get(marie)).status, 200);
  assert.equal((await get(marie, '/api/stats?period=month&start=2026-13')).status, 400);
  assert.equal((await get(marie, '/api/settings')).data.statsAccess, true);

  const { _id } = await User.findOne({ username: 'marie' });
  const allow = (as, allowed) => api.call('POST', `/api/users/${_id}/stats-access`, { as, body: { allowed } });
  assert.equal((await allow(marie, true)).status, 403);
  assert.equal((await allow(admin, 'oui')).status, 400);
  assert.equal((await allow(admin, false)).status, 200);
  assert.equal((await get(marie)).status, 403);
  assert.equal((await get(admin)).status, 200);
  assert.equal((await get(marie, '/api/settings')).data.statsAccess, false);
  assert.deepEqual((await get(admin, '/api/users')).data.map((u) => u.statsAccess), [false, true]);

  // New account: nothing before the admin decides
  await api.call('POST', '/api/users', { as: admin, body: { username: 'nouveau', password: PASSWORD, role: 'user' } });
  assert.equal((await User.findOne({ username: 'nouveau' })).statsAccess, false);
});
