const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { startApp, PASSWORD } = require('./helpers');
const { hashPassword } = require('../utils/password');
const User = require('../models/User');
const Client = require('../models/Client');
const Animal = require('../models/Animal');
const Appointment = require('../models/Appointment');
const AuditLog = require('../models/AuditLog');

let api, session, leroy, martin;
before(async () => {
  api = await startApp('agenda');
  await User.create({ username: 'marie', passwordHash: await hashPassword(PASSWORD) });
  session = (await api.login('marie')).session;
  leroy = await Client.create({ nom: 'Léroy', prenom: 'Anaïs', mobile: '0639980002', tel: '0549000002' });
  martin = await Client.create({ nom: 'Martin', prenom: 'Jean', mobile: '+33639980003' });
  const old = await Client.create({ nom: 'Martinet', archive: true });
  await Animal.create([
    { nom: 'Mina', espece: 'chien', race: 'Caniche', clientId: leroy._id },
    { nom: 'Félix', espece: 'chat', clientId: leroy._id },
    { nom: 'Rex', espece: 'chien', race: 'Labrador', clientId: martin._id },
    { nom: 'Vieux', espece: 'chien', decede: true, clientId: martin._id },
    { nom: 'Rex', espece: 'chien', clientId: old._id },
  ]);
});
after(() => api.stop());

const send = (method, path, body) => api.call(method, path, { as: session, body });
const search = async (params) => (await send('GET', `/api/search?${new URLSearchParams(params)}`)).data;
const names = async (params) => (await search(params)).clients.map((c) => c.nom);
const slot = (start, end) => ({ title: 'Test', start, end });

test('recherche globale : client, animal, race, plusieurs mots, sans accents', async () => {
  assert.deepEqual(await names({ q: 'leroy' }), ['Léroy']);
  assert.deepEqual(await names({ q: 'anais' }), ['Léroy']);
  assert.deepEqual(await names({ q: 'rex' }), ['Martin']);
  assert.deepEqual(await names({ q: 'rex martin' }), ['Martin']);
  assert.deepEqual(await names({ q: 'rex leroy' }), []);
  assert.deepEqual(await names({ q: 'labrador' }), ['Martin']);
  assert.deepEqual(await names({ q: '.*' }), []);
  const { clients, total } = await search({ q: 'felix' });
  assert.equal(total, 1);
  assert.deepEqual(clients[0].animaux.map((a) => a.nom), ['Félix', 'Mina']);
});

test('recherche globale : téléphone, quelle que soit la forme saisie ou enregistrée', async () => {
  for (const q of ['0639980002', '06 39 98 00 02', '+33 6 39 98 00 02', '06.39.98.00.02', '80002']) assert.deepEqual(await names({ q }), ['Léroy'], q);
  for (const q of ['0639980003', '+33639980003']) assert.deepEqual(await names({ q }), ['Martin'], q);
  assert.deepEqual(await names({ q: '05 49' }), ['Léroy']);
});

test('recherche globale : archivés et décédés exclus par défaut, liste complète sans texte', async () => {
  assert.deepEqual(await names({}), ['Léroy', 'Martin']);
  assert.deepEqual(await names({ archives: 'true' }), ['Léroy', 'Martin', 'Martinet']);
  assert.deepEqual(await names({ q: 'vieux' }), []);
  assert.deepEqual(await names({ q: 'vieux', decedes: 'true' }), ['Martin']);
});

test('recherche de clients : nom, animal et téléphone, cumulables', async () => {
  assert.deepEqual(await names({ nom: 'anais leroy' }), ['Léroy']);
  assert.deepEqual(await names({ nom: 'rex' }), []);
  assert.deepEqual(await names({ animal: 'felix' }), ['Léroy']);
  assert.deepEqual(await names({ tel: '06 39 98 00 03' }), ['Martin']);
  assert.deepEqual(await names({ nom: 'martin', animal: 'felix' }), []);
});

test('recherche d\'animaux : nom, race, espèce, avec leur client', async () => {
  const animals = async (params) => (await send('GET', `/api/search/animals?${new URLSearchParams(params)}`)).data.animals;
  const found = async (params) => (await animals(params)).map((a) => a.nom);
  assert.deepEqual(await found({ nom: 'felix' }), ['Félix']);
  assert.deepEqual(await found({ race: 'labrador' }), ['Rex']);
  assert.deepEqual(await found({ espece: 'chat' }), ['Félix']);
  assert.equal((await animals({ nom: 'rex' }))[0].client.nom, 'Martin');
});

test('recherche d\'animaux : les noms commençant par la saisie en premier', async () => {
  const owner = async (nom) => (await Client.create({ nom }))._id;
  const [first, last] = [await owner('Aubert'), await owner('Zola')];
  for (const [nom, clientId] of [['Erios', first], ['Griotte', first], ['Rio', last], ['Rïo', last]]) await Animal.create({ nom, espece: 'Chien', clientId });
  const { data } = await send('GET', '/api/search/animals?nom=rio');
  assert.deepEqual(data.animals.map((a) => a.nom).sort().slice(0, 4), ['Erios', 'Griotte', 'Rio', 'Rïo']);
  assert.deepEqual(data.animals.slice(0, 2).map((a) => a.client.nom), ['Zola', 'Zola']);
  assert.deepEqual(data.animals.slice(2).map((a) => a.nom), ['Erios', 'Griotte']);
  assert.deepEqual(await names({ q: 'rio' }), ['Zola', 'Aubert']);
  assert.deepEqual(await names({ animal: 'rio' }), ['Zola', 'Aubert']);
  await owner('Azola');
  assert.deepEqual(await names({ nom: 'zol' }), ['Zola', 'Azola']);
  assert.deepEqual(await names({ q: 'zol' }), ['Zola', 'Azola']);
});

test('RDV : la fin doit suivre le début, le même jour à Paris', async () => {
  const bad = [
    ['2027-01-05T10:00:00Z', '2027-01-05T10:00:00Z'], ['2027-01-05T10:00:00Z', '2027-01-05T09:00:00Z'],
    ['2027-01-05T10:00:00Z', '2027-01-06T10:00:00Z'], ['2027-01-05T10:00:00Z', 'demain'], [undefined, undefined],
  ];
  for (const [start, end] of bad) assert.equal((await send('POST', '/api/appointments', slot(start, end))).status, 400, `${start} ${end}`);
  assert.equal(await Appointment.countDocuments(), 0);

  const { status, data } = await send('POST', '/api/appointments', slot('2027-01-05T10:00:00Z', '2027-01-05T11:00:00Z'));
  assert.equal(status, 201);
  assert.equal((await send('PUT', `/api/appointments/${data._id}`, { end: '2027-01-05T09:00:00Z' })).status, 400);
  assert.equal((await Appointment.findById(data._id)).end.toISOString(), '2027-01-05T11:00:00.000Z');
});

test('RDV ancien aux dates incohérentes : reste modifiable tant que les dates ne changent pas', async () => {
  const old = await Appointment.create(slot(new Date('2020-01-06T10:00:00Z'), new Date('2020-01-06T10:00:00Z')));
  const { status, data } = await send('PUT', `/api/appointments/${old._id}`, { comment: 'Bain', start: old.start, end: old.end });
  assert.equal(status, 200);
  assert.equal(data.comment, 'Bain');
});

test('création renvoyée après une coupure : pas de doublon, la dernière saisie est gardée', async () => {
  const id = () => String(new mongoose.Types.ObjectId());
  const rdv = { _id: id(), ...slot('2027-02-02T10:00:00Z', '2027-02-02T11:00:00Z') };
  assert.equal((await send('POST', '/api/appointments', rdv)).status, 201);
  assert.equal((await send('POST', '/api/appointments', { ...rdv, title: 'Corrigé' })).status, 201);
  const saved = await Appointment.find({ start: new Date('2027-02-02T10:00:00Z') });
  assert.deepEqual(saved.map((a) => a.title), ['Corrigé']);
  assert.equal(await AuditLog.countDocuments({ action: 'appointment.create', targetId: rdv._id }), 1);

  const client = { _id: id(), nom: 'Petit' };
  await send('POST', '/api/clients', client);
  await send('POST', '/api/clients', client);
  const animal = { _id: id(), nom: 'Filou', espece: 'chien', clientId: client._id };
  await send('POST', '/api/animaux', animal);
  const again = await send('POST', '/api/animaux', animal);
  assert.equal(again.data.client.nom, 'Petit');
  assert.deepEqual([await Client.countDocuments({ nom: 'Petit' }), await Animal.countDocuments({ nom: 'Filou' })], [1, 1]);
});

test('identifiant de création invalide : ignoré', async () => {
  const { status, data } = await send('POST', '/api/clients', { _id: { $gt: '' }, nom: 'Sans identifiant' });
  assert.equal(status, 201);
  assert.match(data._id, /^[0-9a-f]{24}$/);
});

test("agenda : chaque RDV porte l'animal et le contact du client", async () => {
  const mina = await Animal.findOne({ nom: 'Mina' });
  await send('POST', '/api/appointments', { ...slot('2027-03-01T08:00:00Z', '2027-03-01T09:00:00Z'), animalId: String(mina._id) });
  const [rdv] = (await send('GET', '/api/appointments?start=2027-03-01&end=2027-03-06')).data;
  assert.equal(rdv.animal.race, 'Caniche');
  assert.equal(rdv.animal.clientId, String(leroy._id));
  assert.equal(rdv.animal.client.mobile, '0639980002');
});

test('paramètres du salon : valeurs par défaut, contrôle, réservés aux admins', async () => {
  await User.create({ username: 'patron', passwordHash: await hashPassword(PASSWORD), role: 'admin' });
  const admin = (await api.login('patron')).session;
  const save = (body, as = admin) => api.call('POST', '/api/settings', { as, body });
  assert.equal((await send('GET', '/api/settings')).data.salonName, 'Canicoif');
  const saved = await save({ salonName: 'Salon de test', salonPhone: '05 36 49 00 01' });
  assert.deepEqual([saved.data.salonName, saved.data.salonPhone], ['Salon de test', '05 36 49 00 01']);
  for (const body of [{ salonName: '' }, { salonName: 'x'.repeat(41) }, { salonName: { $ne: 1 } }, { salonPhone: 'abc' }]) {
    assert.equal((await save(body)).status, 400, JSON.stringify(body));
  }
  assert.equal((await save({ salonPhone: '' })).status, 200);
  assert.equal((await save({ salonName: 'Pirate' }, session)).status, 403);
});
