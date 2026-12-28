const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApp } = require('./helpers');
const { hashPassword } = require('../utils/password');
const { PASSWORD } = require('./helpers');
const User = require('../models/User');
const Client = require('../models/Client');
const Animal = require('../models/Animal');
const Appointment = require('../models/Appointment');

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

test('plusieurs mobiles : libellés, recherche, principal effacé, saisie contrôlée', async () => {
  const { data } = await api.call('POST', '/api/clients', {
    as: token, body: { nom: 'Couple', mobile: '06 39 98 00 11', mobileLabel: ' Mme ', autresMobiles: [{ label: 'M.', numero: '06.39.98.00.12', x: 1 }, { numero: ' ' }] },
  });
  assert.deepEqual([data.mobile, data.mobileLabel, data.autresMobiles], ['+33639980011', 'Mme', [{ label: 'M.', numero: '+33639980012' }]]);
  assert.equal((await search('/api/clients', { tel: '06 39 98 00 12' }))[0].nom, 'Couple');
  for (const query of ['q', 'tel']) assert.equal((await search('/api/search', { [query]: '0639980012' })).clients[0]?.nom, 'Couple', query);

  const put = (body) => api.call('PUT', `/api/clients/${data._id}`, { as: token, body });
  // A front end that does not know the other mobiles leaves them alone
  assert.equal((await put({ mobile: '0639980013' })).data.autresMobiles.length, 1);
  // The main one is cleared: the next one takes its place, and the field goes away
  const promoted = (await put({ mobile: '', mobileLabel: '', autresMobiles: [{ label: 'M.', numero: '0639980012' }] })).data;
  assert.deepEqual([promoted.mobile, promoted.mobileLabel, promoted.autresMobiles], ['+33639980012', 'M.', undefined]);
  for (const autresMobiles of ['x', { numero: '1' }, Array(6).fill({ numero: '0639980012' })]) assert.equal((await put({ autresMobiles })).status, 400);

  // Saving the same values changes nothing: no line in the log
  const AuditLog = require('../models/AuditLog');
  const before = await AuditLog.countDocuments();
  const same = { mobile: '0639980012', mobileLabel: 'M.', autresMobiles: [{ label: 'Mme', numero: '0639980011' }] };
  await put(same);
  await put(same);
  assert.equal(await AuditLog.countDocuments(), before + 1);
  await put({ mobileLabel: 'M.', autresMobiles: [] });
  await put({ mobileLabel: 'M.', autresMobiles: [] });
  assert.equal(await AuditLog.countDocuments(), before + 2);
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

