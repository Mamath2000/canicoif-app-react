// Duplicate warning: close names, and the search used before a creation
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApp, PASSWORD } = require('./helpers');
const { similarName } = require('../utils/similar');
const { hashPassword } = require('../utils/password');
const User = require('../models/User');
const Client = require('../models/Client');
const Animal = require('../models/Animal');

let api;
let as;
const fx = {};
const similar = async (params) => (await api.call('GET', `/api/search/similar?${new URLSearchParams(params)}`, { as })).data.clients;
const names = (clients) => clients.map((c) => c.nom);

before(async () => {
  api = await startApp('similar');
  await User.create({ username: 'Marie', passwordHash: await hashPassword(PASSWORD) });
  as = (await api.login('Marie')).session;
  fx.durault = await Client.create({ nom: 'Durault', mobile: '+33639980001' });
  fx.archived = await Client.create({ nom: 'Duraud', archive: true });
  fx.other = await Client.create({ nom: 'Lambert', tel: '0536490002', autresMobiles: [{ numero: '+33639980003' }] });
  fx.jelly = await Animal.create({ nom: 'Jelly', espece: 'chien', clientId: fx.durault._id });
  fx.rio = await Animal.create({ nom: 'Rio', espece: 'chien', clientId: fx.durault._id });
  fx.dead = await Animal.create({ nom: 'Jelly', espece: 'chien', clientId: fx.archived._id, decede: true });
  await Animal.create({ nom: 'Jelly', espece: 'chien', clientId: fx.other._id });
});
after(() => api.stop());

test('noms proches', () => {
  for (const [a, b] of [['Durault', 'Duraud'], ['Durault', 'Dureau'], ['Hautebois', 'Hautbois'], ['Léger', 'leger'], ['Jelly', 'Gelly'], ['Philippe', 'Filipe'], ['Le Goff', 'Legoff'], ['Gonzales', 'Gonzalez'], ['Max', 'max '], ['Rio ( Décédé)', 'Rio'], ['Rio (donné', 'rio']]) {
    assert.ok(similarName(a, b), `${a} / ${b}`);
  }
  for (const [a, b] of [['Durault', 'Lambert'], ['Max', 'Mia'], ['Rex', 'Rox'], ['Petit', 'Perrin'], ['', ''], ['Rex', '']]) {
    assert.ok(!similarName(a, b), `${a} / ${b}`);
  }
});

test('nom et animal proches : client actif puis archivé, animal décédé compris', async () => {
  const clients = await similar({ nom: 'Dureau', animal: 'gelly' });
  assert.deepEqual(names(clients), ['Durault', 'Duraud']);
  assert.deepEqual(clients[0].similar.map(({ _id, own }) => [_id, own]), [[String(fx.jelly._id), 'gelly']]);
  assert.equal(clients[0].animaux.length, 2);
  assert.equal(clients[1].archive, true);
  assert.equal(clients[1].animaux[0].decede, true);
});

test('nom seul ou animal seul : pas d\'alerte', async () => {
  assert.deepEqual(await similar({ nom: 'Durault' }), []);
  assert.deepEqual(await similar({ nom: 'Durault', animal: 'Praline' }), []);
  assert.deepEqual(await similar({ nom: 'Moreau', animal: 'Jelly' }), []);
  assert.deepEqual(await similar({}), []);
});

test('même téléphone : quels que soient le nom, le champ et la forme du numéro', async () => {
  for (const tel of ['06 39 98 00 03', '0033639980003', '05.36.49.00.02']) assert.deepEqual(names(await similar({ nom: 'Moreau', tel })), ['Lambert'], tel);
  const both = await similar([['tel', '0639980001'], ['tel', '0639980003']]);
  assert.deepEqual(names(both), ['Durault', 'Lambert']);
  assert.ok(both.every((c) => c.samePhone && c.similar.length === 0));
  assert.deepEqual(await similar({ tel: '0639' }), []);
});

test('fiches en cours de création ignorées, connexion requise', async () => {
  assert.deepEqual(names(await similar({ nom: 'Durault', animal: 'Jelly', exclude: String(fx.durault._id) })), ['Duraud']);
  assert.deepEqual(names(await similar({ nom: 'Durault', animal: 'Jelly', exclude: String(fx.jelly._id) })), ['Duraud']);
  assert.equal((await api.call('GET', '/api/search/similar?nom=a')).status, 401);
});

test('fiche existante : doublons signalés, puis écartés des deux côtés et rétablis', async () => {
  const flagged = async (client) => names((await api.call('GET', `/api/clients/${client._id}/similar`, { as })).data.clients);
  const updatedAt = async () => (await Client.findById(fx.durault._id)).updatedAt.getTime();
  const twin = await Client.create({ nom: 'Lambert', prenom: 'Zoé', mobile: '+33639980003' });
  const date = await updatedAt();
  assert.deepEqual(await flagged(fx.durault), ['Duraud']);
  assert.deepEqual(await flagged(fx.archived), ['Durault']);
  assert.deepEqual(await flagged(twin), ['Lambert']);

  const pair = `/api/clients/${fx.durault._id}/distinct/${fx.archived._id}`;
  for (let i = 0; i < 2; i++) assert.equal((await api.call('PUT', pair, { as })).status, 200);
  assert.deepEqual(await flagged(fx.durault), []);
  assert.deepEqual(await flagged(fx.archived), []);
  assert.deepEqual(await flagged(twin), ['Lambert']);
  // Each client names the other one
  const distinct = async (client) => names((await api.call('GET', `/api/clients/${client._id}/similar`, { as })).data.distinct);
  assert.deepEqual([await distinct(fx.durault), await distinct(fx.archived), await distinct(twin)], [['Duraud'], ['Durault'], []]);
  assert.equal(await updatedAt(), date);
  assert.equal((await Client.findById(fx.durault._id)).nonDoublons.length, 1);
  // Adding an animal to a client does not bring back a pair that was set aside
  assert.deepEqual(names(await similar({ nom: 'Durault', animal: 'Jelly', client: String(fx.durault._id) })), ['Durault']);

  assert.equal((await api.call('DELETE', pair, { as })).status, 200);
  assert.deepEqual(await flagged(fx.archived), ['Durault']);
  assert.equal((await api.call('PUT', `/api/clients/${twin._id}/distinct/${twin._id}`, { as })).status, 404);

  await api.call('PUT', `/api/clients/${twin._id}/distinct/${fx.other._id}`, { as });
  await api.call('DELETE', `/api/clients/${twin._id}`, { as });
  assert.equal((await Client.findById(fx.other._id)).nonDoublons.length, 0);
});

test('nonDoublons : pas modifiable par la fiche client', async () => {
  await api.call('PUT', `/api/clients/${fx.other._id}`, { as, body: { nonDoublons: [String(fx.durault._id)] } });
  assert.equal((await Client.findById(fx.other._id)).nonDoublons.length, 0);
});

test('recherche : doublons possibles seulement', async () => {
  const search = async (query) => names((await api.call('GET', `/api/search?${query}`, { as })).data.clients);
  assert.deepEqual(await search('doublons=true'), ['Durault']); // the other one is archived
  assert.deepEqual(await search('doublons=true&archives=true'), ['Duraud', 'Durault']);
  assert.deepEqual(await search('doublons=true&archives=true&nom=duraud'), ['Duraud']);
  const pair = `/api/clients/${fx.durault._id}/distinct/${fx.archived._id}`;
  await api.call('PUT', pair, { as });
  assert.deepEqual(await search('doublons=true&archives=true'), []);
  await api.call('DELETE', pair, { as });
});

test('numéro partagé par beaucoup de fiches : ignoré', async () => {
  const mobile = '+33639980099';
  const crowd = await Client.create(['Aa', 'Bb', 'Cc', 'Dd', 'Ee', 'Ff'].map((nom) => ({ nom, mobile })));
  const flagged = async () => (await api.call('GET', `/api/clients/${crowd[0]._id}/similar`, { as })).data.clients.length;
  const listed = async () => (await api.call('GET', '/api/search?doublons=true', { as })).data.total;
  assert.deepEqual([await flagged(), await listed()], [5, 7]);
  await Client.create({ nom: 'Gg', mobile });
  assert.deepEqual([await flagged(), await listed()], [0, 1]);
});
