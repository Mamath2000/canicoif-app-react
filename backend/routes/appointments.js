const express = require('express');
const router = express.Router();
const Appointment = require('../models/Appointment');
const Animal = require('../models/Animal'); // Assure-toi que c'est bien importé
const { pick, changedFields, APPOINTMENT_FIELDS } = require('../utils/pick');
const { audit } = require('../utils/audit');
const Reminder = require('../models/Reminder');
const { reminderId } = require('../models/Reminder');
const { dayOf, parisDayStart, parisParts } = require('../utils/time');
const GlobalSettings = require('../models/GlobalSettings');
const { describeReminder, stateOf } = require('../sms/reminders');
const { createOnce } = require('../utils/createOnce');

// Error text for dates that the agenda could not show, or null
function datesError({ start, end }) {
  if (!(start instanceof Date) || !(end instanceof Date) || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 'Dates invalides';
  if (end <= start) return 'La fin doit être après le début';
  const [a, b] = [parisParts(start), parisParts(end)];
  return a.year === b.year && a.month === b.month && a.day === b.day ? null : 'Le rendez-vous doit tenir dans une seule journée';
}


router.get('/', async (req, res) => {
  try {
    let { start, end } = req.query;
    let query = {};
    if (start && end) {
      // Jours YYYY-MM-DD, de minuit à minuit à l'heure de Paris (fin exclue)
      const startDate = parisDayStart(start);
      const endDate = parisDayStart(end);
      if (!startDate || !endDate) return res.status(400).json({ error: 'Dates invalides' });
      query.start = { $gte: startDate, $lt: endDate };
    }

    const appointments = await Appointment.find(query).lean();

    // On récupère tous les animaux concernés en une seule requête
    const animalIds = appointments.map(a => a.animalId).filter(Boolean);
    const animaux = await Animal.find({ _id: { $in: animalIds } })
      .select('nom espece race taille couleur comportement dateNaissance decede clientId')
      .populate('clientId', 'nom prenom tel mobile mobileLabel autresMobiles smsMode')
      .lean();
    const animauxById = {};
    animaux.forEach(({ clientId: client, ...a }) => { animauxById[a._id.toString()] = { ...a, clientId: client?._id, client }; });

    // SMS reminders: one per client and day
    const reminderIdOf = (a) => reminderId(animauxById[a.animalId?.toString()]?.clientId, dayOf(a.start));
    const reminders = await Reminder.find({ _id: { $in: appointments.filter((a) => a.animalId).map(reminderIdOf) } }).lean();
    const reminderById = new Map(reminders.map((r) => [r._id, describeReminder(r)]));
    // The message announces the first appointment of the client that day
    const firstStart = new Map();
    for (const a of appointments) {
      const id = reminderIdOf(a);
      if (!animauxById[a.animalId?.toString()]?.decede && !(firstStart.get(id) <= a.start)) firstStart.set(id, a.start);
    }
    const settings = await GlobalSettings.read();
    const now = new Date();
    const reminderState = (a, { client, decede } = {}) => (settings.smsEnabled && client && !decede
      ? stateOf({ client, start: firstStart.get(reminderIdOf(a)) }, reminderById.get(reminderIdOf(a)), settings, now)
      : undefined);

    // On ajoute le comportement dynamiquement à chaque rendez-vous
    const result = appointments.map(a => {
      const animal = animauxById[a.animalId?.toString()];
      return {
        ...a,
        animal: animal,
        reminder: reminderState(a, animal),
        comportement: animal?.comportement || ""
      };
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST
router.post('/', async (req, res) => {
  try {
    const fields = pick(req.body, APPOINTMENT_FIELDS);
    const { document: appointment, created } = await createOnce(Appointment, req.body._id, {
      ...fields, highlight: fields.highlight || false, comment: fields.comment || "", tarif: fields.tarif || null,
    }, datesError);
    if (created) await audit(req, 'appointment.create', { targetId: appointment._id, target: appointment.title });

    // Met à jour la date de modification de l'animal
    if (appointment.animalId) {
      await Animal.findByIdAndUpdate(appointment.animalId, { $set: { updatedAt: new Date() } });
    }
    
    res.status(201).json(appointment);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  if (!id || id === "undefined") {
    return res.status(400).json({ error: "Id manquant ou invalide" });
  }
  try {
    const deleted = await Appointment.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ error: "Rendez-vous non trouvé" });
    }
    await audit(req, 'appointment.delete', { targetId: deleted._id, target: deleted.title });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Erreur serveur" });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ error: "Rendez-vous non trouvé" });
    }
    const updates = pick(req.body, APPOINTMENT_FIELDS);
    Object.keys(updates).forEach(key => {
      if (updates[key] !== undefined) {
        appointment[key] = updates[key];
      }
    });
    const fields = changedFields(appointment);
    // Only when the dates change: an old record must stay editable
    if (fields.includes('start') || fields.includes('end')) {
      const invalid = datesError(appointment);
      if (invalid) return res.status(400).json({ error: invalid });
    }
    await appointment.save();
    if (fields.length) await audit(req, 'appointment.update', { targetId: appointment._id, target: appointment.title, fields });

    // Met à jour la date de modification de l'animal lié au rendez-vous
    if (appointment.animalId) {
      await Animal.findByIdAndUpdate(appointment.animalId, { $set: { updatedAt: new Date() } });
    }

    res.json(appointment);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;