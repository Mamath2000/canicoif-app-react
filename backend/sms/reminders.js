// Reminders of the appointments of a day: one message per client, whatever the number of animals
const Appointment = require('../models/Appointment');
const Animal = require('../models/Animal');
const Client = require('../models/Client');
const Reminder = require('../models/Reminder');
const GlobalSettings = require('../models/GlobalSettings');
const { reminderId } = require('../models/Reminder');
const { audit } = require('../utils/audit');
const { phoneKind, toE164 } = require('../utils/phone');
const { addDays, atTime, dayOf, parisDate, parisDayStart, parisParts, weekday } = require('../utils/time');
const { buildMessage, MAX_PARTS } = require('./message');
const { getProvider } = require('./providers');

const PROVIDER_TIMEOUT_MS = 20_000;
const STUCK_MS = 5 * 60_000;

const modeOf = (client) => client.smsMode || 'demand';

// Day when the reminders of an appointment day are sent: the day before, or the Friday before a Monday
const sendDayOf = (day, settings) => addDays(day, weekday(day) === 1 && settings.smsMonday === 'friday' ? -3 : -1);
const sendTimeOf = (day, settings) => atTime(sendDayOf(day, settings), settings.smsTime);

// [{ client, start, appointments: [{ _id, start, animal }] }] of a day, in order. Deceased animals are left out.
async function clientsOfDay(day, clientId) {
  const animalFilter = clientId ? { _id: { $in: await Animal.find({ clientId }).distinct('_id') } } : null;
  const appointments = await Appointment.find({
    start: { $gte: parisDayStart(day), $lt: parisDayStart(addDays(day, 1)) }, animalId: animalFilter ? animalFilter._id : { $ne: null },
  }).sort({ start: 1 }).select('animalId start createdAt').lean();
  const animals = await Animal.find({ _id: { $in: appointments.map((a) => a.animalId) }, decede: { $ne: true } }).select('nom clientId').lean();
  const clients = await Client.find({ _id: { $in: animals.map((a) => a.clientId) } }).select('nom prenom mobile tel smsMode').lean();
  const animalById = new Map(animals.map((a) => [String(a._id), a]));
  const clientById = new Map(clients.map((c) => [String(c._id), c]));

  const groups = new Map();
  for (const { _id, animalId, start, createdAt } of appointments) {
    const animal = animalById.get(String(animalId));
    const client = animal && clientById.get(String(animal.clientId));
    if (!client) continue;
    const key = String(client._id);
    if (!groups.has(key)) groups.set(key, { client, start, appointments: [] });
    groups.get(key).appointments.push({ _id, start, createdAt, animal: animal.nom });
  }
  return [...groups.values()];
}

// What the pages show of a reminder, or null
function describeReminder(reminder, now = new Date()) {
  if (!reminder) return null;
  const { status, lastAt, start, sends } = reminder;
  const last = sends.at(-1);
  const stuck = status === 'sending' && now - lastAt > STUCK_MS;
  return {
    status: stuck ? 'failed' : status, at: lastAt, start, count: sends.length, simulated: last?.provider === 'log',
    ...(stuck ? { error: 'Envoi interrompu : le SMS est peut-être parti' } : last?.error && { error: last.error }),
  };
}

// State of the reminder of a client for a day
function stateOf({ client, start }, reminder, settings, now) {
  if (reminder) return reminder.status !== 'failed' && reminder.start.getTime() !== start.getTime() && start > now ? 'changed' : reminder.status;
  if (start <= now) return 'past';
  if (phoneKind(client.mobile) !== 'mobile') return 'unreachable';
  if (modeOf(client) === 'never') return 'refused';
  return modeOf(client) === 'auto' && settings.smsAuto && now < sendTimeOf(dayOf(start), settings) ? 'planned' : 'todo';
}

async function remindersOfDay(day, now = new Date()) {
  const [settings, groups, reminders] = await Promise.all([GlobalSettings.read(), clientsOfDay(day), Reminder.find({ day }).lean()]);
  const byClient = new Map(reminders.map((r) => [String(r.clientId), describeReminder(r, now)]));
  return groups.map((group) => {
    const { client, start, appointments } = group;
    const reminder = byClient.get(String(client._id)) || null;
    return {
      client: { _id: client._id, nom: client.nom, prenom: client.prenom, mobile: client.mobile, tel: client.tel },
      start, appointments: appointments.map(({ _id, start: at, animal }) => ({ _id, start: at, animal })),
      phone: phoneKind(client.mobile), mode: modeOf(client), state: stateOf(group, reminder, settings, now), reminder,
    };
  });
}

// SMS billed since the start of the month, with the current provider
async function monthUsage(now = new Date()) {
  const { year, month } = parisParts(now);
  const since = parisDate(year, month, 1);
  const [row] = await Reminder.aggregate([
    { $match: { 'sends.at': { $gte: since } } },
    { $unwind: '$sends' },
    { $match: { 'sends.at': { $gte: since }, 'sends.status': { $ne: 'failed' }, 'sends.provider': getProvider().name } },
    { $group: { _id: null, parts: { $sum: '$sends.parts' } } },
  ]);
  return row?.parts || 0;
}

const isDuplicate = (error) => error.code === 11000;

// Takes the reminder of a client for a day, before calling the provider. False if another request has it, or sent it.
// known: number of messages already sent that the user saw when asking for one more.
async function claim(id, fields, known, now) {
  if (!known) {
    try {
      await Reminder.create({ _id: id, ...fields, status: 'sending', lastAt: now, sends: [] });
      return true;
    } catch (error) {
      if (!isDuplicate(error)) throw error;
    }
  }
  const free = { $or: [{ status: { $ne: 'sending' } }, { lastAt: { $lt: new Date(now - STUCK_MS) } }] };
  // Without known, only a message that never left can be sent again
  const expected = known ? { sends: { $size: known } } : { $or: [{ status: 'failed' }, { status: 'sending', lastAt: { $lt: new Date(now - STUCK_MS) } }] };
  return Boolean(await Reminder.findOneAndUpdate({ _id: id, $and: [free, expected] }, { $set: { ...fields, status: 'sending', lastAt: now } }));
}

const withTimeout = (promise) => {
  let timer;
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Pas de réponse du fournisseur : le SMS est peut-être parti')), PROVIDER_TIMEOUT_MS); });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

// Sends the reminder of a client for a day. Returns { ok } or { ok: false, error, capReached }.
// origin: 'auto' (scheduler) or 'manual' ; known: see claim()
async function sendReminder({ clientId, day, origin, known = 0, req = {}, now = new Date() }) {
  const refuse = (error, more) => ({ ok: false, error, ...more });
  const [settings, [group]] = await Promise.all([GlobalSettings.read(), clientsOfDay(day, clientId)]);
  if (!group) return refuse('Aucun rendez-vous ce jour-là');
  const upcoming = group.appointments.filter((a) => a.start > now);
  if (!upcoming.length) return refuse('Rendez-vous déjà passé');
  const { client } = group;
  if (phoneKind(client.mobile) !== 'mobile') return refuse('Pas de mobile valide');
  if (modeOf(client) === 'never') return refuse('Ce client ne veut pas de SMS');
  if (settings.smsTemplate.includes('{telephone}') && !settings.salonPhone) return refuse('Renseigner le téléphone du salon dans les paramètres');

  const { start } = upcoming[0];
  const message = buildMessage(settings, { animals: [...new Set(upcoming.map((a) => a.animal))], start }, now);
  if (message.parts > MAX_PARTS) return refuse('Message trop long');
  if (await monthUsage(now) + message.parts > settings.smsMonthlyCap) return refuse('Plafond mensuel de SMS atteint', { capReached: true });

  const id = reminderId(client._id, day);
  if (!await claim(id, { clientId: client._id, day, start }, known, now)) return refuse('Rappel déjà envoyé');

  const provider = getProvider();
  const username = req.user?.username || 'automatique';
  const send = { at: now, to: toE164(client.mobile), text: message.text, parts: message.parts, origin, username, provider: provider.name };
  try {
    const { providerId } = await withTimeout(provider.send({ to: send.to, text: send.text, parts: send.parts, reference: `${id}:${known}` }));
    Object.assign(send, { status: 'sent', providerId });
  } catch (error) {
    Object.assign(send, { status: 'failed', error: error.message });
  }
  await Reminder.updateOne({ _id: id }, { $set: { status: send.status, lastAt: now }, $push: { sends: send } });
  await audit(req, send.status === 'sent' ? 'sms.send' : 'sms.failure', {
    user: req.user || { username }, targetId: client._id, target: [client.prenom, client.nom].filter(Boolean).join(' '),
  });
  return send.status === 'sent' ? { ok: true } : refuse(send.error);
}

// Asks the provider what became of the last messages
async function refreshStatuses(now = new Date()) {
  const provider = getProvider();
  if (!provider.fetchStatuses) return;
  const pending = await Reminder.find({ status: 'sent', lastAt: { $gt: new Date(now - 3 * 86400_000) } }).limit(200).lean();
  const own = pending.filter((r) => r.sends.at(-1)?.provider === provider.name && r.sends.at(-1).providerId);
  if (!own.length) return;
  const statuses = await provider.fetchStatuses(own.map((r) => r.sends.at(-1).providerId));
  for (const reminder of own) {
    const { providerId } = reminder.sends.at(-1);
    const result = statuses.get(providerId);
    if (!result) continue;
    await Reminder.updateOne(
      { _id: reminder._id, status: 'sent', 'sends.providerId': providerId },
      { $set: { status: result.status, 'sends.$.status': result.status, ...(result.error && { 'sends.$.error': result.error }) } },
    );
  }
}

module.exports = { clientsOfDay, stateOf, describeReminder, modeOf, monthUsage, refreshStatuses, remindersOfDay, sendDayOf, sendReminder, sendTimeOf };
