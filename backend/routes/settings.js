// Paramètres globaux de l'application (lecture : tous ; modification : admin)
const express = require('express');
const GlobalSettings = require('../models/GlobalSettings');
const User = require('../models/User');
const { isAdmin } = require('../middleware/auth');
const { audit } = require('../utils/audit');
const { hasStatsAccess } = require('../utils/statsAccess');
const { templateError } = require('../sms/message');
const router = express.Router();

const oneOf = (...values) => (value) => (values.includes(value) ? null : `valeurs possibles : ${values.join(', ')}`);
const isBoolean = (value) => (typeof value === 'boolean' ? null : 'valeur oui/non attendue');

// Check of each setting: error text, or null
const CHECKS = {
  showStatsFlag: isBoolean,
  trustedDeviceDays: (value) => (Number.isInteger(value) && value >= 1 && value <= 90 ? null : 'entre 1 et 90 jours'),
  salonName: (value) => (typeof value === 'string' && value.trim() && value === value.trim() && value.length <= 40 ? null : 'nom du salon de 1 à 40 caractères'),
  salonPhone: (value) => (typeof value === 'string' && /^(\+?\d[\d .-]{4,18})?$/.test(value) ? null : 'numéro de téléphone du salon invalide'),
  smsEnabled: isBoolean,
  smsAuto: isBoolean,
  // Nobody wants a reminder at night
  smsTime: (value) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(value) && value >= '08:00' && value <= '20:00' ? null : "heure d'envoi entre 8:00 et 20:00"),
  smsMonday: oneOf('friday', 'sunday'),
  smsDefaultMode: oneOf('auto', 'demand', 'never'),
  smsMonthlyCap: (value) => (Number.isInteger(value) && value >= 0 && value <= 5000 ? null : 'plafond entre 0 et 5000 SMS'),
  smsTemplate: templateError,
  require2fa: async (value) => {
    if (typeof value !== 'boolean') return isBoolean(value);
    const missing = value ? await User.find({ 'totp.enabledAt': null }).distinct('username') : [];
    return missing.length ? `comptes sans double authentification : ${missing.join(', ')}` : null;
  },
};

// statsAccess: of the account that asks
router.get('/', async (req, res) => {
  const settings = await GlobalSettings.read();
  res.json({ ...settings, statsAccess: hasStatsAccess(req.account, settings) });
});

// Only the settings present in the request are changed
router.post('/', isAdmin, async (req, res) => {
  const current = await GlobalSettings.read();
  const changes = {};
  for (const [key, check] of Object.entries(CHECKS)) {
    const value = req.body?.[key];
    if (value === undefined || value === current[key]) continue;
    const error = await check(value);
    if (error) return res.status(400).json({ error: `Paramètre refusé : ${error}` });
    changes[key] = value;
  }
  if (Object.keys(changes).length) {
    await GlobalSettings.updateOne({}, { $set: changes }, { upsert: true });
    await audit(req, 'settings.update', { fields: Object.keys(changes) });
  }
  res.json(await GlobalSettings.read());
});

module.exports = router;
