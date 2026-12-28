const Client = require('../models/Client');
const Animal = require('../models/Animal');
const Appointment = require('../models/Appointment');
const Reminder = require('../models/Reminder');
const Merge = require('../models/Merge');

const { reminderId } = Reminder;
const SILENT = { timestamps: false }; // the dates of the last changes stay as they are
const isEmpty = (value) => value === undefined || value === null || value === '';
const FILLED = ['race', 'taille', 'couleur', 'comportement', 'dateNaissance', 'activiteDefault', 'tarif'];

// Title given by default to the appointments of an animal, as in the front end (lib/animals.ts)
const defaultTitle = ({ nom, race }, client) => `${nom}${client.nom ? ` (${client.nom})` : ''}${race ? ` - ${race}` : ''}`;
const hasDefaultTitle = ({ title }, { nom }) => !title || title === nom || title.startsWith(`${nom} (`) || title.startsWith(`${nom} - `);

// Merges the client `merged` into the client `kept` (documents). fields: final values of the client ; pairs: { animals: [id, id], decede }, one
// animal of each client, that are the same one. Without transactions on a single MongoDB server: everything is copied first, the client is deleted last,
// so that nothing is lost if the server stops in between, and the merge can be done again.
async function mergeClients({ kept, merged, fields, pairs, username }) {
  const animals = await Animal.find({ clientId: { $in: [kept._id, merged._id] } }).lean();
  const find = (id, client) => animals.find((a) => String(a._id) === String(id) && String(a.clientId) === String(client._id));
  const same = pairs.map(({ animals: [one, two] }) => [find(one, kept), find(two, merged)]);
  const used = same.flat().map((a) => a && String(a._id));
  if (used.includes(undefined) || new Set(used).size !== used.length) throw new Error('Les animaux ont changé : rouvrir la fusion');

  const before = kept.toObject();
  const others = [...(kept.nonDoublons || []), ...(merged.nonDoublons || [])].map(String);
  // A refusal of the SMS reminders on either client stays
  const smsMode = [kept, merged].some((client) => client.smsMode === 'never') ? { smsMode: 'never' } : {};
  kept.set({ ...fields, ...smsMode, nonDoublons: [...new Set(others)].filter((id) => id !== String(kept._id) && id !== String(merged._id)) });
  await kept.validate({ validateModifiedOnly: true });

  // Same animal: the one seen last stays, completed with the other one. A name without a note in brackets is preferred: "Rio", not "Rio (décédé)"
  const plans = await Promise.all(same.map(async (pair, i) => {
    const last = await Promise.all(pair.map(async (a) => (await Appointment.findOne({ animalId: a._id }).sort({ start: -1 }).select('start').lean())?.start || 0));
    const [stays, goes] = last[1] > last[0] ? [pair[1], pair[0]] : pair;
    const filled = Object.fromEntries(FILLED.filter((key) => isEmpty(stays[key]) && !isEmpty(goes[key])).map((key) => [key, goes[key]]));
    if (stays.nom.includes('(') && !goes.nom.includes('(')) filled.nom = goes.nom;
    if (typeof pairs[i].decede === 'boolean') filled.decede = pairs[i].decede;
    return { pair, stays, goes, filled, appointments: await Appointment.find({ animalId: { $in: pair.map((a) => a._id) } }).select('animalId title').lean() };
  }));
  const reminders = await Reminder.find({ clientId: merged._id }).lean();
  await Merge.create({
    at: new Date(), username, keptId: kept._id, mergedId: merged._id,
    clients: [before, merged.toObject()], animals, appointments: plans.flatMap((plan) => plan.appointments), reminders,
  });

  for (const { pair, stays, goes, filled, appointments } of plans) {
    if (Object.keys(filled).length) await Animal.updateOne({ _id: stays._id }, { $set: filled }, SILENT);
    const final = { ...stays, ...filled };
    const title = defaultTitle(final, kept);
    const renamed = pair.filter(({ nom }) => nom !== final.nom)
      .flatMap((animal) => appointments.filter((a) => String(a.animalId) === String(animal._id) && hasDefaultTitle(a, animal)).map((a) => a._id));
    if (renamed.length) await Appointment.updateMany({ _id: { $in: renamed } }, { $set: { title } }, SILENT);
    await Appointment.updateMany({ animalId: goes._id }, { $set: { animalId: stays._id } }, SILENT);
    await Animal.deleteOne({ _id: goes._id });
  }
  await Animal.updateMany({ clientId: merged._id }, { $set: { clientId: kept._id } }, SILENT);

  // The identifier of a reminder holds the client: written again under the other one. Its messages count in the month: none is lost.
  for (const { _id, clientId, sends, ...reminder } of reminders) {
    await Reminder.updateOne({ _id: reminderId(kept._id, reminder.day) }, { $setOnInsert: { ...reminder, clientId: kept._id }, $addToSet: { sends: { $each: sends } } }, { upsert: true });
    await Reminder.deleteOne({ _id });
  }

  await kept.save({ validateModifiedOnly: true });
  // Pairs set aside by other clients
  await Client.updateMany({ nonDoublons: merged._id }, { $addToSet: { nonDoublons: kept._id } }, SILENT);
  await Client.updateMany({ nonDoublons: merged._id }, { $pull: { nonDoublons: merged._id } }, SILENT);
  await Client.deleteOne({ _id: merged._id });
}

module.exports = { mergeClients };
