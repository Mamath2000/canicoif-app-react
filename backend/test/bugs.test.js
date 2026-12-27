const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApp } = require('./helpers');
const { hashPassword } = require('../utils/password');
const { PASSWORD } = require('./helpers');
const User = require('../models/User');
const Client = require('../models/Client');
const Animal = require('../models/Animal');
const Appointment = require('../models/Appointment');
const { weekStats, monthStats } = require('../routes/stats');

let api, token;
before(async () => {
  api = await startApp('bugs');
  await User.create({ username: 'marie', passwordHash: await hashPassword(PASSWORD) });
  token = (await api.login('marie')).session;
});
after(() => api.stop());

const get = async (path) => (await api.call('GET', path, { as: token })).data;
const search = (path, params) => get(`${path}?${new URLSearchParams(params)}`);

test('recherche : les métacaractères sont pris au pied de la lettre', async () => {
  const client = await Client.create({ nom: 'Durand (Paul)' });
  await Client.create({ nom: 'Durand' });
  await Animal.create({ nom: 'M. Rex*', espece: 'chien', race: 'Bichon [x]', clientId: client._id });
  await Animal.create({ nom: 'Max', espece: 'chien', clientId: client._id });

  assert.deepEqual((await search('/api/clients', { nom: 'durand (' })).map((c) => c.nom), ['Durand (Paul)']);
  assert.deepEqual(await search('/api/clients', { nom: '.*' }), []);
  assert.equal((await search('/api/clients', { animal: 'rex*' })).length, 1);
  assert.deepEqual((await search('/api/animaux', { nom: 'm.' })).map((a) => a.nom), ['M. Rex*']);
  assert.equal((await search('/api/animaux', { race: '[x' })).length, 1);
  assert.deepEqual(await search('/api/clients', { tel: '+' }), []);
});

test('téléphone : enregistré sans séparateurs, retrouvé quelle que soit la saisie', async () => {
  const { status, data } = await api.call('POST', '/api/clients', {
    as: token, body: { nom: 'Petit', mobile: '06 39 98.01-24', tel: '+33 5 36 49 10 22' },
  });
  assert.equal(status, 201);
  assert.equal(data.mobile, '+33639980124');
  assert.equal(data.tel, '+33536491022');
  for (const tel of ['06.39.98', '0639980124', '06 39', '+33 6 39']) assert.equal((await search('/api/clients', { tel })).length, 1, tel);
  const updated = await api.call('PUT', `/api/clients/${data._id}`, { as: token, body: { mobile: '07.00.55.51.20' } });
  assert.equal(updated.data.mobile, '+33700555120');
});

test('agenda : la semaine commence et finit à minuit, heure de Paris', async () => {
  const at = (iso) => Appointment.create({ title: iso, start: new Date(iso), end: new Date(Date.parse(iso) + 3600e3) });
  await at('2026-07-12T21:59:00Z'); // Sunday 23:59
  await at('2026-07-12T22:00:00Z'); // Monday 00:00
  await at('2026-07-19T21:59:00Z'); // Sunday 23:59
  await at('2026-07-19T22:00:00Z'); // next Monday 00:00
  const titles = (await search('/api/appointments', { start: '2026-07-13', end: '2026-07-20' })).map((a) => a.title).sort();
  assert.deepEqual(titles, ['2026-07-12T22:00:00Z', '2026-07-19T21:59:00Z']);
  assert.equal((await api.call('GET', '/api/appointments?start=x&end=y', { as: token })).status, 400);
  await Appointment.deleteMany({});
});

test('statistiques : semaine 53, et année ISO distincte de l\'année civile', async () => {
  const at = (iso) => ({ title: 'x', start: new Date(iso), end: new Date(iso) });
  await Appointment.create([
    at('2025-12-29T09:00:00Z'), // week 1 of 2026, calendar year 2025
    at('2026-12-29T09:00:00Z'), // week 53 of 2026
    at('2027-01-01T09:00:00Z'), // week 53 of 2026, calendar year 2027
    at('2027-01-04T09:00:00Z'), // week 1 of 2027
    at('2026-12-31T23:30:00Z'), // 1 January 2027 in Paris
  ]);
  const week = await weekStats(new Date('2026-12-30T12:00:00Z'));
  assert.equal(week.labels.length, 53);
  assert.equal(week.datasets[0].label, 'Année 2026');
  assert.equal(week.datasets[0].data[52], 3);
  assert.equal(week.datasets[0].data[0], 1);

  // On 2 January 2027, the current ISO year is still 2026
  assert.equal((await weekStats(new Date('2027-01-02T12:00:00Z'))).datasets[0].label, 'Année 2026');
  const next = await weekStats(new Date('2027-01-05T12:00:00Z'));
  assert.equal(next.datasets[0].data[0], 1);
  assert.equal(next.datasets[1].data[52], 3);

  const month = await monthStats(new Date('2027-01-02T12:00:00Z'));
  assert.equal(month.datasets[0].label, 'Année 2027');
  assert.equal(month.datasets[0].data[0], 3);
  assert.equal(month.datasets[1].data[11], 1);
  assert.equal((await weekStats(new Date('2025-06-01T12:00:00Z'))).labels.length, 52);
});
