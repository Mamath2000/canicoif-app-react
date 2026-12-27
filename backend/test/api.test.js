// Tests des routes métier
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { startApp, PASSWORD } = require('./helpers');
const { hashPassword } = require('../utils/password');
const User = require('../models/User');
const Client = require('../models/Client');
const Animal = require('../models/Animal');
const Appointment = require('../models/Appointment');

const YEAR = new Date().getFullYear();
const fx = {};
let api;
const call = (...args) => api.call(...args);

before(async () => {
  api = await startApp('api');

  fx.admin = await User.create({ username: 'admin', passwordHash: await hashPassword(PASSWORD), role: 'admin' });
  fx.user = await User.create({ username: 'Marie', passwordHash: await hashPassword(PASSWORD), role: 'user' });

  fx.martin = await Client.create({ nom: 'Martin', prenom: 'Paul' });
  fx.archived = await Client.create({ nom: 'Archivé', prenom: 'Ancien', archive: true });
  for (let i = 0; i < 6; i++) await Client.create({ nom: `Client${i}` });

  // Animaux : updatedAt croissant dans l'ordre de création (le dernier est le plus récent)
  const day = (d) => new Date(Date.UTC(YEAR, 0, d, 12));
  fx.rex = await Animal.create({ nom: 'Rex', espece: 'Chien', clientId: fx.martin._id, comportement: 'calme' });
  fx.rexArchived = await Animal.create({ nom: 'Rex', espece: 'Chien', clientId: fx.archived._id });
  fx.felix = await Animal.create({ nom: 'Felix', espece: 'Chat', clientId: fx.martin._id, decede: true });
  for (let i = 0; i < 6; i++) await Animal.create({ nom: `Animal${i}`, espece: 'Chien', clientId: fx.martin._id });
  const all = await Animal.find().sort({ _id: 1 });
  for (const [i, a] of all.entries()) await Animal.collection.updateOne({ _id: a._id }, { $set: { updatedAt: day(i + 1) } });

  // RDV : semaine du 2 au 8 mars de l'année courante, un RDV hors semaine, un l'année précédente
  const at = (y, m, d) => new Date(Date.UTC(y, m - 1, d, 10));
  await Appointment.create([
    { animalId: fx.rex._id, title: 'Rex', start: at(YEAR, 3, 3), end: at(YEAR, 3, 3) },
    { title: 'Indisponible', start: at(YEAR, 3, 5), end: at(YEAR, 3, 5) },
    { animalId: fx.rex._id, title: 'Rex', start: at(YEAR, 3, 20), end: at(YEAR, 3, 20) },
    { animalId: fx.rex._id, title: 'Rex', start: at(YEAR - 1, 3, 4), end: at(YEAR - 1, 3, 4) },
  ]);

  fx.tAdmin = (await api.login('admin')).session;
  fx.tUser = (await api.login('Marie')).session;
});
after(() => api.stop());

test('routes admin : utilisateurs et modification des paramètres', async () => {
  assert.equal((await call('GET', '/api/users', { as: fx.tUser })).status, 403);
  const users = await call('GET', '/api/users', { as: fx.tAdmin });
  assert.equal(users.status, 200);
  assert.ok(users.data.every((u) => !JSON.stringify(u).match(/hash|secret/i)));
  assert.equal((await call('POST', '/api/settings', { as: fx.tUser, body: { showStatsFlag: true } })).status, 403);
  assert.equal((await call('POST', '/api/settings', { as: fx.tAdmin, body: { showStatsFlag: true } })).status, 200);
  assert.equal((await call('GET', '/api/settings', { as: fx.tUser })).data.showStatsFlag, true);
});

test('erreurs de l\'API sous la clé "error"', async () => {
  const dup = await call('POST', '/api/users', { as: fx.tAdmin, body: { username: 'Marie', password: PASSWORD, role: 'user' } });
  assert.equal(dup.status, 409);
  assert.equal(typeof dup.data.error, 'string');
  const missing = await call('GET', `/api/animaux/${new mongoose.Types.ObjectId()}`, { as: fx.tUser });
  assert.equal(missing.status, 404);
  assert.equal(typeof missing.data.error, 'string');
  assert.equal((await call('GET', '/api/inconnue', { as: fx.tUser })).status, 404);
  // Pas de 403 (déconnexion côté front) pour une règle métier
  const delAdmin = await call('DELETE', `/api/users/${fx.admin._id}`, { as: fx.tAdmin });
  assert.equal(delAdmin.status, 400);
  assert.equal(typeof delAdmin.data.error, 'string');
});

// --- Animaux ---

test('animaux récents : triés par date de modification, limités', async () => {
  const { data } = await call('GET', '/api/animaux?recents=true', { as: fx.tUser });
  assert.equal(data.length, 5);
  const dates = data.map((a) => new Date(a.updatedAt).getTime());
  assert.deepEqual(dates, [...dates].sort((a, b) => b - a));
  assert.ok(data.every((a) => a.client && a.client.nom));
});

test('animaux : exclusion des clients archivés et des décédés', async () => {
  const withArchived = await call('GET', '/api/animaux?nom=rex', { as: fx.tUser });
  assert.equal(withArchived.data.length, 2);
  const active = await call('GET', '/api/animaux?nom=rex&exclureClientsArchives=true', { as: fx.tUser });
  assert.deepEqual(active.data.map((a) => String(a._id)), [String(fx.rex._id)]);
  const ofArchived = await call('GET', `/api/animaux?clientId=${fx.archived._id}&exclureClientsArchives=true`, { as: fx.tUser });
  assert.deepEqual(ofArchived.data, []);
  const alive = await call('GET', '/api/animaux?nom=felix&exclureDecedes=true', { as: fx.tUser });
  assert.deepEqual(alive.data, []);
});

test('animal : historique des rendez-vous', async () => {
  const { data } = await call('GET', `/api/animaux/${fx.rex._id}?withAppointments=true`, { as: fx.tUser });
  assert.equal(data.appointments.length, 3);
});

// --- Clients ---

test('clients : recherche, archivés exclus par défaut, animaux joints', async () => {
  assert.equal((await call('GET', '/api/clients?nom=archiv', { as: fx.tUser })).data.length, 0);
  assert.equal((await call('GET', '/api/clients?nom=archiv&exclureArchives=false', { as: fx.tUser })).data.length, 1);
  assert.equal((await call('GET', '/api/clients?nom=client', { as: fx.tUser })).data.length, 5);
  const { data } = await call('GET', '/api/clients?nom=martin&withAnimaux=true', { as: fx.tUser });
  assert.equal(data[0].animaux.length, 8);
});

test('modifications : seuls les champs métier sont écrits', async () => {
  const before = await Client.findById(fx.martin._id).lean();
  const res = await call('PUT', `/api/clients/${fx.martin._id}`, {
    as: fx.tUser,
    body: { tel: '0102030405', createdAt: '2000-01-01T00:00:00.000Z', pirate: 'x' },
  });
  assert.equal(res.status, 200);
  const after = await Client.findById(fx.martin._id).lean();
  assert.equal(after.tel, '0102030405');
  assert.equal(after.createdAt.getTime(), before.createdAt.getTime());
  assert.ok(!('pirate' in after));

  const rdv = await Appointment.findOne({ title: 'Indisponible' });
  const fixedId = new mongoose.Types.ObjectId();
  const upd = await call('PUT', `/api/appointments/${rdv._id}`, { as: fx.tUser, body: { comment: 'ok', _id: fixedId, createdAt: '2000-01-01' } });
  assert.equal(upd.status, 200);
  assert.equal(upd.data.comment, 'ok');
  assert.equal(String(upd.data._id), String(rdv._id));
  assert.notEqual(new Date(upd.data.createdAt).getFullYear(), 2000);
});

// --- Rendez-vous et statistiques ---

test('rendez-vous de la semaine, avec le comportement de l\'animal', async () => {
  const week = `start=${YEAR}-03-02&end=${YEAR}-03-09`;
  const { data } = await call('GET', `/api/appointments?${week}`, { as: fx.tUser });
  assert.equal(data.length, 2);
  assert.equal(data.find((r) => r.animalId).comportement, 'calme');
});

test('statistiques par mois et par semaine', async () => {
  const month = (await call('GET', '/api/stats/rdv-per-month', { as: fx.tUser })).data;
  assert.equal(month.labels.length, 12);
  assert.equal(month.datasets[0].data[2], 3); // mars de l'année courante
  assert.equal(month.datasets[1].data[2], 1); // mars de l'année précédente
  const week = (await call('GET', '/api/stats/rdv-per-week', { as: fx.tUser })).data;
  assert.ok([52, 53].includes(week.labels.length));
});
