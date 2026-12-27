// SMS reminders: state of a day, sending, history of a client
const express = require('express');
const mongoose = require('mongoose');
const GlobalSettings = require('../models/GlobalSettings');
const Reminder = require('../models/Reminder');
const { isAdmin } = require('../middleware/auth');
const { parisDayStart } = require('../utils/time');
const { exampleMessage, templateError } = require('../sms/message');
const { getProvider } = require('../sms/providers');
const { monthUsage, remindersOfDay, sendReminder, sendTimeOf } = require('../sms/reminders');
const router = express.Router();

const isDay = (day) => typeof day === 'string' && Boolean(parisDayStart(day));

router.get('/', async (req, res) => {
  const { day } = req.query;
  if (!isDay(day)) return res.status(400).json({ error: 'Jour invalide' });
  const [settings, rows, used] = await Promise.all([GlobalSettings.read(), remindersOfDay(day), monthUsage()]);
  res.json({
    day, rows, sendAt: sendTimeOf(day, settings), auto: settings.smsAuto,
    month: { used, cap: settings.smsMonthlyCap }, simulated: getProvider().simulated, example: exampleMessage(settings),
  });
});

// { day, clients: [{ id, known }] } ; known: number of messages already sent, as shown to the user
router.post('/send', async (req, res) => {
  const { day, clients } = req.body || {};
  const valid = Array.isArray(clients) && clients.length > 0 && clients.length <= 100
    && clients.every((c) => mongoose.isValidObjectId(c?.id) && typeof c.id === 'string' && (c.known === undefined || (Number.isInteger(c.known) && c.known >= 0)));
  if (!isDay(day) || !valid) return res.status(400).json({ error: 'Demande invalide' });
  if (!(await GlobalSettings.read()).smsEnabled) return res.status(403).json({ error: 'Les rappels SMS sont désactivés' });
  const results = [];
  for (const { id, known } of clients) results.push({ id, ...await sendReminder({ clientId: id, day, origin: 'manual', known, req }) });
  res.json({ results });
});

// Last messages sent to a client
router.get('/client/:id', async (req, res) => {
  const reminders = await Reminder.find({ clientId: req.params.id }).sort({ lastAt: -1 }).limit(20).lean();
  res.json(reminders
    .flatMap(({ day, sends }) => sends.map(({ at, status, error, text, provider }) => ({ day, at, status, error, text, simulated: provider === 'log' })))
    .sort((a, b) => b.at - a.at));
});

// Text and number of SMS of a template that is not saved yet
router.post('/preview', isAdmin, async (req, res) => {
  const template = req.body?.template;
  const invalid = templateError(template);
  if (invalid) return res.status(400).json({ error: `Message refusé : ${invalid}` });
  res.json({ ...exampleMessage({ ...await GlobalSettings.read(), smsTemplate: template }), simulated: getProvider().simulated });
});

module.exports = router;
