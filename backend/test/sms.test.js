const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { startApp, PASSWORD } = require('./helpers');
const { hashPassword } = require('../utils/password');
const { parisDate } = require('../utils/time');
const { phoneKind, toE164, toNational } = require('../utils/phone');
const { measure, toGsm7 } = require('../sms/gsm7');
const { buildMessage, DEFAULT_TEMPLATE, templateError } = require('../sms/message');
const { DRIVERS, providerError } = require('../sms/providers');
const { monthUsage, refreshStatuses, remindersOfDay, sendReminder } = require('../sms/reminders');
const { tick } = require('../sms/scheduler');
const { cleanUp, normalizePhones } = require('../scripts/normalize-phones');
const User = require('../models/User');
const Client = require('../models/Client');
const Animal = require('../models/Animal');
const Appointment = require('../models/Appointment');
const GlobalSettings = require('../models/GlobalSettings');
const Reminder = require('../models/Reminder');
const SchedulerState = require('../models/SchedulerState');
const AuditLog = require('../models/AuditLog');

// Driver of the tests: keeps the messages, and can fail
const sent = [];
let failure = null;
let statuses = new Map();
DRIVERS.fake = {
  name: 'fake', simulated: true,
  async send(message) {
    await new Promise((resolve) => { setTimeout(resolve, 5); });
    if (failure) throw new Error(failure);
    sent.push(message);
    return { providerId: `fake-${sent.length}` };
  },
  fetchStatuses: async () => statuses,
};

let api, admin, marie;
before(async () => {
  process.env.SMS_PROVIDER = 'fake';
  api = await startApp('sms');
  await User.create({ username: 'patron', passwordHash: await hashPassword(PASSWORD), role: 'admin' });
  await User.create({ username: 'marie', passwordHash: await hashPassword(PASSWORD) });
  admin = (await api.login('patron')).session;
  marie = (await api.login('marie')).session;
});
after(() => { delete process.env.SMS_PROVIDER; return api.stop(); });

beforeEach(async () => {
  sent.length = 0;
  failure = null;
  statuses = new Map();
  await Promise.all([Client, Animal, Appointment, Reminder, SchedulerState, GlobalSettings].map((m) => m.deleteMany({})));
  await GlobalSettings.create({ smsEnabled: true, smsAuto: true, salonPhone: '05 36 49 00 00' });
});

// Tuesday 5 January 2027 ; the appointments are on the 6th unless told otherwise
const at = (day, hour, minute = 0, month = 1) => parisDate(2027, month, day, hour, minute);
const LONG_AGO = at(1, 9, 0);
let phones = 10;
async function booking({ mode = 'auto', mobile = `+336399800${phones++}`, names = ['Rex'], starts = [at(6, 10, 45)], createdAt = LONG_AGO, ...client } = {}) {
  const owner = await Client.create({ nom: 'Dupont', mobile, ...(mode && { smsMode: mode }), ...client });
  const animals = await Animal.create(names.map((nom) => ({ nom, espece: 'chien', clientId: owner._id })));
  const appointments = [];
  for (const [i, start] of starts.entries()) {
    const [doc] = await Appointment.create([{ animalId: animals[i % animals.length]._id, start, end: new Date(start.getTime() + 3600_000), createdAt }], { timestamps: false });
    appointments.push(doc);
  }
  return { owner, animals, appointments };
}
// Scheduler already running before the set time
const running = (now) => SchedulerState.create({ _id: 'sms', heartbeat: new Date(now - 60_000) });
const tickAt = async (now) => { await SchedulerState.updateOne({ _id: 'sms' }, { heartbeat: new Date(now - 60_000) }, { upsert: true }); await tick(now); };
const state = async (day = '2027-01-06', now = at(5, 11)) => (await remindersOfDay(day, now)).map((r) => r.state);

test('numéros : format international, mobile, fixe, étranger, vide', () => {
  for (const typed of ['06 39 98 01 24', '06.39.98.01.24', '+33 6 39 98 01 24', '+33 (0)6 39 98 01 24', '0033639980124', '+33639980124']) assert.equal(toE164(typed), '+33639980124', typed);
  assert.equal(toNational('+33639980124'), '0639980124');
  assert.equal(toE164(''), '');
  assert.deepEqual(['0639980124', '0700555120', '0536491022', '+32470123456', '6', '', undefined].map(phoneKind), ['mobile', 'mobile', 'landline', 'foreign', 'invalid', 'missing', 'missing']);
});

test('alphabet GSM-7 : remplacements et nombre de SMS', () => {
  assert.equal(toGsm7('Forêt, garçon, août, Noël, œuf, l’été… « à »'), 'Foret, garcon, aout, Noel, oeuf, l\'été... " à "');
  assert.equal(toGsm7('Rex 🐶 demain'), 'Rex demain');
  assert.deepEqual([160, 161, 306, 307].map((n) => measure('a'.repeat(n)).parts), [1, 2, 2, 3]);
  assert.deepEqual(measure('10€'), { length: 4, parts: 1 });
});

test('message : demain, aujourd\'hui, lundi, plusieurs animaux, changement d\'heure', () => {
  const settings = { smsTemplate: DEFAULT_TEMPLATE, salonName: 'Canicoif', salonPhone: '05 36 49 00 00' };
  const text = (animals, start, now) => buildMessage(settings, { animals, start }, now).text;
  assert.equal(text(['Lola'], at(6, 10, 45), at(5, 15)), 'Canicoif : rappel de votre RDV pour Lola demain mercredi 06/01 à 10h45. Pour annuler : 05 36 49 00 00');
  assert.match(text(['Rex', 'Mina', 'Oslo'], at(5, 14), at(5, 9)), /Rex, Mina et Oslo aujourd'hui mardi 05\/01 à 14h\./);
  assert.match(text(['Rex', 'Mina'], at(11, 9), at(8, 15)), /Rex et Mina lundi 11\/01 à 9h\./);
  // Summer time starts on Sunday 28 March 2027, winter time on Sunday 31 October
  assert.match(text(['Rex'], at(29, 9, 0, 3), at(28, 15, 0, 3)), /demain lundi 29\/03 à 9h\./);
  assert.match(text(['Rex'], at(1, 9, 0, 11), at(31, 23, 30, 10)), /demain lundi 01\/11 à 9h\./);
});

test('modèle de message : champs inconnus et longueur refusés', () => {
  assert.equal(templateError(DEFAULT_TEMPLATE), null);
  assert.match(templateError('Bonjour {prenom}'), /champ inconnu.*prenom/);
  assert.match(templateError(''), /vide/);
  assert.match(templateError('a'.repeat(401)), /trop long/);
  assert.equal(templateError(undefined), 'message vide');
});

test('envoi automatique : la veille à l\'heure dite, une seule fois', async () => {
  await booking();
  await tickAt(at(5, 14, 59));
  assert.equal(sent.length, 0);
  assert.deepEqual(await state('2027-01-06', at(5, 14, 59)), ['planned']);
  await tickAt(at(5, 15, 0));
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /Rex demain mercredi 06\/01 à 10h45/);
  await tickAt(at(5, 15, 1));
  await Promise.all([tickAt(at(5, 15, 2)), tickAt(at(5, 15, 2))]);
  assert.equal(sent.length, 1);
  assert.deepEqual(await state('2027-01-06', at(5, 15, 3)), ['sent']);
});

test('envoi automatique : ni « à la demande », ni « jamais », ni mode absent, ni sans mobile, ni animal décédé, ni désactivé', async () => {
  await booking({ mode: 'demand' });
  await booking({ mode: 'never' });
  await booking({ mode: null });
  await booking({ mobile: '0536491022' });
  await booking({ mobile: '' });
  const { animals } = await booking();
  await Animal.updateOne({ _id: animals[0]._id }, { decede: true });
  await tickAt(at(5, 15));
  assert.equal(sent.length, 0);
  assert.deepEqual((await state()).sort(), ['refused', 'todo', 'todo', 'unreachable', 'unreachable']);

  await booking();
  await GlobalSettings.updateOne({}, { smsAuto: false });
  await tickAt(at(5, 15, 1));
  assert.equal(sent.length, 0);
});

test('un seul SMS pour plusieurs animaux, à la première heure', async () => {
  await booking({ names: ['Rex', 'Mina'], starts: [at(6, 14), at(6, 9)] });
  await tickAt(at(5, 15));
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /Mina et Rex demain mercredi 06\/01 à 9h\./);
});

test('RDV du lundi : vendredi, ou dimanche selon le réglage', async () => {
  await booking({ starts: [at(11, 9)] });
  await tickAt(at(8, 15)); // Friday
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /lundi 11\/01 à 9h/);

  await booking({ starts: [at(18, 9)] });
  await GlobalSettings.updateOne({}, { smsMonday: 'sunday' });
  await tickAt(at(15, 15));
  assert.equal(sent.length, 1);
  await tickAt(at(17, 15)); // Sunday
  assert.equal(sent.length, 2);
  assert.match(sent[1].text, /demain lundi 18\/01/);
});

test('heure de Paris : même heure affichée en été et en hiver', async () => {
  await booking({ starts: [at(2, 9, 0, 11)] }); // Tuesday 2 November, winter time
  await tickAt(new Date('2027-11-01T13:59:00Z'));
  assert.equal(sent.length, 0);
  await tickAt(new Date('2027-11-01T14:00:00Z'));
  assert.equal(sent.length, 1);
  await booking({ starts: [at(6, 9, 0, 7)] }); // summer time
  await tickAt(new Date('2027-07-05T12:59:00Z'));
  assert.equal(sent.length, 1);
  await tickAt(new Date('2027-07-05T13:00:00Z'));
  assert.equal(sent.length, 2);
});

test('RDV annulé, passé, déplacé', async () => {
  const cancelled = await booking();
  await Appointment.deleteOne({ _id: cancelled.appointments[0]._id });
  const moved = await booking();
  await tickAt(at(5, 15));
  assert.equal(sent.length, 1);

  // Moved within the day: shown, never sent again by itself. Moved to another day: a new reminder is planned.
  await Appointment.updateOne({ _id: moved.appointments[0]._id }, { start: at(6, 16), end: at(6, 17) });
  assert.deepEqual(await state('2027-01-06', at(5, 15, 10)), ['changed']);
  await tickAt(at(5, 15, 10));
  assert.equal(sent.length, 1);
  await Appointment.updateOne({ _id: moved.appointments[0]._id }, { start: at(7, 9), end: at(7, 10) });
  assert.deepEqual(await state('2027-01-07', at(5, 16)), ['planned']);
  await tickAt(at(6, 15));
  assert.equal(sent.length, 2);

  const past = await sendReminder({ clientId: moved.owner._id, day: '2027-01-07', origin: 'manual', known: 1, now: at(7, 9, 1) });
  assert.match(past.error, /déjà passé/);
});

test('RDV pris après l\'heure d\'envoi : reste à envoyer', async () => {
  await booking({ createdAt: at(5, 15, 5) });
  await tickAt(at(5, 15, 6));
  assert.equal(sent.length, 0);
  assert.deepEqual(await state('2027-01-06', at(5, 15, 6)), ['todo']);
});

test('redémarrage court : la suite part ; arrêt long ou base restaurée : rien ne repart', async () => {
  await booking();
  await running(at(5, 14, 58));
  await tick(at(5, 15, 4)); // stopped for 7 minutes
  assert.equal(sent.length, 1);

  // The copy of 3:00 is restored at 15:10: the reminder sent at 15:04 is missing from it
  await Reminder.deleteMany({});
  await SchedulerState.updateOne({ _id: 'sms' }, { heartbeat: at(5, 3) });
  await tick(at(5, 15, 10));
  await tick(at(5, 15, 11));
  assert.equal(sent.length, 1);
  assert.deepEqual(await state('2027-01-06', at(5, 15, 12)), ['todo']);
  // The next day is normal
  await booking({ starts: [at(7, 9)] });
  await tickAt(at(6, 15));
  assert.equal(sent.length, 2);
  // First start of all, after the set time
  await SchedulerState.deleteMany({});
  await booking({ starts: [at(8, 9)] });
  await tick(at(7, 15, 5));
  assert.equal(sent.length, 2);
});

test('trop tard dans la journée : rien ne part tout seul', async () => {
  await booking();
  await tickAt(at(5, 15, 30));
  assert.equal(sent.length, 0);
});

test('envoi à la demande : double clic, confirmation du renvoi, échec puis nouvel essai', async () => {
  const { owner } = await booking({ mode: 'demand' });
  const send = (known) => sendReminder({ clientId: owner._id, day: '2027-01-06', origin: 'manual', known, now: at(5, 11) });
  failure = 'Crédit épuisé';
  assert.deepEqual(await send(), { ok: false, error: 'Crédit épuisé' });
  assert.deepEqual(await state(), ['failed']);
  failure = null;
  const results = await Promise.all([send(), send(), send()]);
  assert.equal(results.filter((r) => r.ok).length, 1);
  assert.equal(sent.length, 1);
  assert.match((await send()).error, /déjà envoyé/);
  // Two messages are known (the failure and the success): one more, once
  assert.deepEqual((await Promise.all([send(2), send(2)])).filter((r) => r.ok).length, 1);
  assert.equal(sent.length, 2);
  assert.equal(new Set(sent.map((m) => m.reference)).size, 2);
});

test('serveur arrêté pendant l\'envoi : signalé, jamais renvoyé tout seul', async () => {
  const { owner } = await booking();
  await Reminder.create({ _id: `${owner._id}:2027-01-06`, clientId: owner._id, day: '2027-01-06', start: at(6, 10, 45), status: 'sending', lastAt: at(5, 15) });
  await tickAt(at(5, 15, 10));
  assert.equal(sent.length, 0);
  const [row] = await remindersOfDay('2027-01-06', at(5, 15, 10));
  assert.equal(row.state, 'failed');
  assert.match(row.reminder.error, /peut-être parti/);
  assert.equal((await sendReminder({ clientId: owner._id, day: '2027-01-06', origin: 'manual', now: at(5, 15, 10) })).ok, true);
});

test('plafond mensuel : compté en SMS, échecs exclus, envoi bloqué et admin prévenu', async () => {
  await GlobalSettings.updateOne({}, { smsMonthlyCap: 2 });
  for (let i = 0; i < 4; i += 1) await booking();
  failure = 'Refusé';
  const [{ client }] = await remindersOfDay('2027-01-06', at(5, 11));
  await sendReminder({ clientId: client._id, day: '2027-01-06', origin: 'manual', now: at(5, 11) });
  assert.equal(await monthUsage(at(5, 12)), 0);
  failure = null;
  await tickAt(at(5, 15));
  assert.equal(sent.length, 2);
  assert.equal(await monthUsage(at(5, 16)), 2);
  assert.equal(await monthUsage(at(1, 0, 0, 2)), 0, 'nouveau mois');

  await GlobalSettings.updateOne({}, { smsMonthlyCap: 0 });
  assert.equal((await api.call('GET', '/api/banner', { as: admin })).data.smsCapReached, true);
  assert.equal((await api.call('GET', '/api/banner', { as: marie })).data.smsCapReached, false);
});

test('statut du fournisseur : reçu, échec', async () => {
  await booking();
  await booking();
  await tickAt(at(5, 15));
  statuses = new Map([['fake-1', { status: 'delivered' }], ['fake-2', { status: 'failed', error: 'Numéro inconnu' }]]);
  await refreshStatuses(at(5, 15, 5));
  assert.deepEqual((await state('2027-01-06', at(5, 15, 6))).sort(), ['delivered', 'failed']);
});

test('téléphone du salon obligatoire s\'il est dans le message', async () => {
  const { owner } = await booking();
  await GlobalSettings.updateOne({}, { salonPhone: '' });
  assert.match((await sendReminder({ clientId: owner._id, day: '2027-01-06', origin: 'manual', now: at(5, 11) })).error, /téléphone du salon/);
  assert.equal(sent.length, 0);
});

test('API : envoi, état dans l\'agenda, historique, contrôles, journal', async () => {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(Date.now() + 2 * 86400_000));
  const [y, m, d] = day.split('-').map(Number);
  const { owner } = await booking({ mode: 'demand', starts: [parisDate(y, m, d, 10)], prenom: 'Serge' });
  const get = (path, as = marie) => api.call('GET', path, { as });
  const send = (body, as = marie) => api.call('POST', '/api/reminders/send', { as, body });

  assert.equal((await api.call('GET', `/api/reminders?day=${day}`)).status, 401);
  assert.equal((await get('/api/reminders?day=2027-02-30')).status, 400);
  const { data } = await get(`/api/reminders?day=${day}`);
  assert.deepEqual([data.rows.length, data.rows[0].state, data.simulated, data.month.cap], [1, 'todo', true, 150]);
  assert.match(data.example.text, /Lola/);

  for (const body of [{}, { day }, { day, clients: [] }, { day, clients: [{ id: { $ne: null } }] }, { day, clients: [{ id: String(owner._id), known: -1 }] }]) assert.equal((await send(body)).status, 400, JSON.stringify(body));
  assert.deepEqual((await send({ day, clients: [{ id: String(owner._id) }] })).data.results, [{ id: String(owner._id), ok: true }]);
  assert.match((await send({ day, clients: [{ id: String(owner._id) }] })).data.results[0].error, /déjà envoyé/);

  const nextDay = new Date(Date.parse(day) + 86400_000).toISOString().slice(0, 10);
  const [appointment] = (await get(`/api/appointments?start=${day}&end=${nextDay}`)).data;
  assert.deepEqual([appointment.reminder, appointment.animal.client.smsMode], ['sent', 'demand']);
  const history = (await get(`/api/reminders/client/${owner._id}`)).data;
  assert.deepEqual([history.length, history[0].day, history[0].status], [1, day, 'sent']);
  const log = await AuditLog.findOne({ action: 'sms.send', username: 'marie' }).lean();
  assert.equal(log.target, 'Serge Dupont');

  // Deleting a client deletes the messages
  assert.equal((await api.call('DELETE', `/api/clients/${owner._id}`, { as: marie })).status, 200);
  assert.equal(await Reminder.countDocuments({ clientId: owner._id }), 0);
});

test('API : mobile normalisé, mode par défaut des nouveaux clients, mode contrôlé', async () => {
  await api.call('POST', '/api/settings', { as: admin, body: { smsDefaultMode: 'auto' } });
  const create = (body) => api.call('POST', '/api/clients', { as: marie, body: { nom: 'Test', ...body } });
  const { data } = await create({ mobile: '06 39 98 00 42', tel: '05 36 49 00 42' });
  assert.deepEqual([data.mobile, data.tel, data.smsMode], ['+33639980042', '0536490042', 'auto']);
  assert.equal((await create({ smsMode: 'never' })).data.smsMode, 'never');
  assert.equal((await create({ smsMode: 'spam' })).status, 400);
  assert.equal((await api.call('PUT', `/api/clients/${data._id}`, { as: marie, body: { smsMode: 'never' } })).data.smsMode, 'never');
  assert.equal((await api.call('GET', '/api/search?q=06 39 98 00 42', { as: marie })).data.total, 1);
});

test('plusieurs mobiles : un seul SMS, au numéro principal', async () => {
  await booking({ mobile: '+33639980071', mobileLabel: 'Mme', autresMobiles: [{ label: 'M.', numero: '+33639980072' }] });
  await tickAt(at(5, 15, 0));
  assert.deepEqual(sent.map((s) => s.to), ['+33639980071']);
});

test('API : réglages contrôlés, aperçu réservé à l\'admin', async () => {
  const save = (body) => api.call('POST', '/api/settings', { as: admin, body });
  for (const body of [{ smsTime: '7:00' }, { smsTime: '21:00' }, { smsTime: '15:60' }, { smsMonday: 'x' }, { smsDefaultMode: 'x' }, { smsMonthlyCap: -1 }, { smsMonthlyCap: 1.5 }, { smsTemplate: '{x}' }, { smsAuto: 'oui' }]) {
    assert.equal((await save(body)).status, 400, JSON.stringify(body));
  }
  assert.equal((await save({ smsTime: '16:30', smsMonday: 'sunday', smsMonthlyCap: 100, smsAuto: false })).data.smsTime, '16:30');
  const preview = (as, template) => api.call('POST', '/api/reminders/preview', { as, body: { template } });
  assert.match((await preview(admin, 'RDV de {animal} à {heure}')).data.text, /RDV de Lola à 10h45/);
  assert.equal((await preview(admin, '{oups}')).status, 400);
  assert.equal((await preview(marie, 'x')).status, 403);
});

test('fournisseur : inconnu refusé, pas de vrai envoi depuis une instance de test', () => {
  const saved = { ...process.env };
  try {
    process.env.SMS_PROVIDER = 'inconnu';
    assert.match(providerError(), /inconnu/);
    DRIVERS.real = { name: 'real', simulated: false };
    Object.assign(process.env, { SMS_PROVIDER: 'real', TEST_BANNER: 'true' });
    assert.match(providerError(), /instance de test/);
    process.env.TEST_BANNER = 'false';
    assert.equal(providerError(), null);
  } finally {
    delete DRIVERS.real;
    process.env.SMS_PROVIDER = saved.SMS_PROVIDER;
    if (saved.TEST_BANNER === undefined) delete process.env.TEST_BANNER; else process.env.TEST_BANNER = saved.TEST_BANNER;
  }
});

test('nettoyage des numéros : simulation, écriture, retour au format national', async () => {
  assert.equal(cleanUp({ mobile: '+33639980124', tel: '' }), null);
  assert.equal(cleanUp({ mobile: '', tel: '0536490001' }), null);
  assert.deepEqual(cleanUp({ mobile: '06.39.98.01.24' }).set, { mobile: '+33639980124' });
  assert.deepEqual(cleanUp({ mobile: '6' }).set, { mobile: '', commentaire: 'Ancien mobile : 6' });
  assert.deepEqual(cleanUp({ mobile: '6', commentaire: 'Mordeur' }).set, { mobile: '', commentaire: 'Mordeur\nAncien mobile : 6' });
  assert.deepEqual(cleanUp({ mobile: '  ' }).set, { mobile: '' });
  assert.deepEqual(cleanUp({ mobile: '-', tel: '0639980124' }).set, { mobile: '+33639980124', commentaire: 'Ancien mobile : -' });
  assert.deepEqual(cleanUp({ mobile: '0536490001', tel: '' }).set, { mobile: '', tel: '0536490001' });
  assert.deepEqual(cleanUp({ mobile: '0536490001', tel: '0639980124' }).set, { mobile: '+33639980124', tel: '0536490001' });
  assert.equal(cleanUp({ mobile: '0536490001', tel: '0536490002' }).set, undefined);
  assert.equal(cleanUp({ mobile: '+32470123456' }).set, undefined);
  assert.equal(cleanUp({ mobile: '06399801' }).set, undefined);

  await Client.collection.insertMany([{ nom: 'A', mobile: '0639980124' }, { nom: 'B', mobile: '6' }, { nom: 'C' }].map((c) => ({ _id: new mongoose.Types.ObjectId(), ...c })));
  const mobiles = async () => (await Client.find().sort({ nom: 1 }).lean()).map((c) => c.mobile);
  assert.equal((await normalizePhones()).total, 3);
  assert.deepEqual(await mobiles(), ['0639980124', '6', undefined]);
  await normalizePhones({ apply: true });
  assert.deepEqual(await mobiles(), ['+33639980124', '', undefined]);
  assert.deepEqual((await normalizePhones()).report, {});
  await normalizePhones({ apply: true, national: true });
  assert.deepEqual(await mobiles(), ['0639980124', '', undefined]);
});

test('rappels désactivés : rien ne part, rien n’apparaît dans l’agenda', async () => {
  await GlobalSettings.updateOne({}, { smsEnabled: false });
  const { owner } = await booking();
  await tickAt(at(5, 15, 1));
  const refused = await api.call('POST', '/api/reminders/send', { as: admin, body: { day: '2027-01-06', clients: [{ id: String(owner._id) }] } });
  assert.equal(refused.status, 403);
  assert.equal(sent.length, 0);
  const week = await api.call('GET', '/api/appointments?start=2027-01-04&end=2027-01-11', { as: admin });
  assert.equal(week.data.length, 1);
  assert.equal(week.data[0].reminder, undefined);
});
