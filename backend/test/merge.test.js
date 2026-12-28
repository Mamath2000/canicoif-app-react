// Merge of two clients: nothing is lost, and what was before is kept
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApp, PASSWORD } = require('./helpers');
const { hashPassword } = require('../utils/password');
const model = (name) => require(`../models/${name}`);
const [User, Client, Animal, Appointment, Reminder, Merge, AuditLog] = ['User', 'Client', 'Animal', 'Appointment', 'Reminder', 'Merge', 'AuditLog'].map(model);

let api;
let as;
before(async () => {
  api = await startApp('merge');
  await User.create({ username: 'Marie', passwordHash: await hashPassword(PASSWORD) });
  as = (await api.login('Marie')).session;
});
after(() => api.stop());

const merge = (kept, body) => api.call('POST', `/api/clients/${kept._id}/merge`, { as, body });
const day = (n) => new Date(Date.UTC(2026, 2, n, 10));
const visit = (animal, n, title) => ({ animalId: animal._id, title, start: day(n), end: day(n) });

test('animal commun réuni, autres animaux, RDV, rappels et paires écartées repris', async () => {
  const third = await Client.create({ nom: 'Tiers' });
  const kept = await Client.create({ nom: 'Hautbois', commentaire: 'Matin' });
  const other = await Client.create({ nom: 'Hautebois', smsMode: 'never', archive: true, nonDoublons: [third._id] });
  await Client.updateOne({ _id: third._id }, { nonDoublons: [other._id] });
  const old = await Animal.create({ nom: 'Cookie (décédé)', espece: 'chien', race: 'Caniche', tarif: 40, clientId: kept._id });
  const last = await Animal.create({ nom: 'Cooky', espece: 'chien', clientId: other._id });
  const rio = await Animal.create({ nom: 'Rio', espece: 'chat', clientId: other._id });
  await Appointment.create([visit(old, 1, 'Cookie (décédé) (Hautbois) - Caniche'), visit(old, 2, 'Titre libre'), visit(last, 5, 'Cooky (Hautebois)'), visit(rio, 6, 'Rio (Hautebois)')]);
  const sent = (n) => ({ at: day(n), to: '+33639980001', status: 'sent', origin: 'manual' });
  await Reminder.create([
    { _id: Reminder.reminderId(kept._id, '2026-03-05'), clientId: kept._id, day: '2026-03-05', start: day(5), status: 'sent', lastAt: day(4), sends: [sent(3)] },
    { _id: Reminder.reminderId(other._id, '2026-03-05'), clientId: other._id, day: '2026-03-05', start: day(5), status: 'sent', lastAt: day(4), sends: [sent(4)] },
    { _id: Reminder.reminderId(other._id, '2026-03-06'), clientId: other._id, day: '2026-03-06', start: day(6), status: 'sent', lastAt: day(5), sends: [sent(5)] },
  ]);

  const { status, data } = await merge(kept, {
    other: String(other._id),
    client: { nom: 'Hautebois', prenom: 'Léa', mobile: '06 39 98 00 01', autresMobiles: [{ numero: '0639980002' }], tel: '05 36 49 00 01', commentaire: 'Matin\nSoir', archive: false },
    sameAnimals: [{ animals: [String(old._id), String(last._id)], decede: true }],
  });
  assert.equal(status, 200);
  assert.deepEqual([data.nom, data.prenom, data.mobile, data.autresMobiles[0].numero, data.tel, data.archive, data.smsMode], ['Hautebois', 'Léa', '+33639980001', '+33639980002', '0536490001', false, 'never']);
  assert.equal(await Client.findById(other._id), null);

  // The animal seen last stays, completed with the other one
  const animals = await Animal.find().sort({ nom: 1 }).lean();
  assert.deepEqual(animals.map((a) => [String(a._id), a.nom, String(a.clientId)]), [[String(last._id), 'Cooky', String(kept._id)], [String(rio._id), 'Rio', String(kept._id)]]);
  assert.deepEqual([animals[0].race, animals[0].tarif, animals[0].decede], ['Caniche', 40, true]);
  const visits = await Appointment.find().sort({ start: 1 }).lean();
  assert.deepEqual(visits.map((a) => String(a.animalId)), [last, last, last, rio].map((a) => String(a._id)));
  assert.deepEqual(visits.map((a) => a.title), ['Cooky (Hautebois) - Caniche', 'Titre libre', 'Cooky (Hautebois)', 'Rio (Hautebois)']);

  const reminders = await Reminder.find().sort({ day: 1 }).lean();
  assert.deepEqual(reminders.map((r) => [r._id, r.sends.length]), [[`${kept._id}:2026-03-05`, 2], [`${kept._id}:2026-03-06`, 1]]);
  assert.deepEqual((await Client.findById(third._id)).nonDoublons.map(String), [String(kept._id)]);
  assert.deepEqual((await Client.findById(kept._id)).nonDoublons.map(String), [String(third._id)]);

  const copy = await Merge.findOne().lean();
  assert.deepEqual([copy.username, copy.clients.map((c) => c.nom), copy.animals.length, copy.appointments.length, copy.reminders.length], ['Marie', ['Hautbois', 'Hautebois'], 3, 3, 2]);
  assert.equal((await AuditLog.findOne({ action: 'client.merge' })).target, 'Hautbois / Hautebois');
});

test('le nom sans mention est gardé, même sur la fiche la plus ancienne', async () => {
  const [kept, other] = await Client.create([{ nom: 'Un' }, { nom: 'Deux' }]);
  const one = await Animal.create({ nom: 'Plume', espece: 'chat', clientId: kept._id });
  const two = await Animal.create({ nom: 'Plume (décédée)', espece: 'chat', clientId: other._id });
  await Appointment.create([visit(one, 1, 'Plume (Un)'), visit(two, 9, 'Plume (décédée) (Deux)')]);
  assert.equal((await merge(kept, { other: String(other._id), client: { nom: 'Un' }, sameAnimals: [{ animals: [String(one._id), String(two._id)], decede: false }] })).status, 200);
  const [left, ...rest] = await Animal.find({ clientId: kept._id }).lean();
  assert.deepEqual([String(left._id), left.nom, left.decede, rest.length], [String(two._id), 'Plume', false, 0]);
  assert.equal(await Appointment.countDocuments({ animalId: two._id }), 2);
});

test('demandes refusées : rien ne change', async () => {
  const [kept, other] = await Client.create([{ nom: 'Un' }, { nom: 'Deux' }]);
  const animal = await Animal.create({ nom: 'Rex', espece: 'chien', clientId: kept._id });
  const copies = await Merge.countDocuments();
  const pair = (...animals) => ({ other: String(other._id), client: { nom: 'Un' }, sameAnimals: [{ animals: animals.map(String) }] });
  assert.equal((await merge(kept, { other: String(kept._id), client: { nom: 'Un' } })).status, 400);
  assert.equal((await merge(kept, { client: { nom: 'Un' } })).status, 400);
  assert.equal((await merge(kept, { other: '000000000000000000000000', client: { nom: 'Un' } })).status, 404);
  assert.equal((await merge(kept, { other: String(other._id), client: { nom: '' } })).status, 400);
  assert.equal((await merge(kept, pair(animal._id, animal._id))).status, 400);
  assert.equal((await merge(kept, { ...pair(), sameAnimals: [null] })).status, 400);
  assert.equal(await Merge.countDocuments(), copies);
  assert.deepEqual([(await Client.findById(other._id)).nom, String((await Animal.findById(animal._id)).clientId)], ['Deux', String(kept._id)]);
});
