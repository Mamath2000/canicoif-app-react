// Statistics, for the accounts that the admin has allowed
const express = require('express');
const GlobalSettings = require('../models/GlobalSettings');
const { lapsedClients } = require('../stats/lapsed');
const { parsePeriod } = require('../stats/period');
const { report } = require('../stats/report');
const { hasStatsAccess } = require('../utils/statsAccess');
const router = express.Router();

router.use(async (req, res, next) => {
  if (hasStatsAccess(req.account, await GlobalSettings.read())) return next();
  res.status(403).json({ error: 'Statistiques non accessibles avec ce compte' });
});

// ?period=year|quarter|month&start=YYYY-MM (first month) ; the period in progress by default
router.get('/', async (req, res) => {
  const period = parsePeriod(req.query);
  if (!period) return res.status(400).json({ error: 'Période invalide' });
  res.json(await report(period));
});

router.get('/lapsed', async (req, res) => {
  res.json(await lapsedClients());
});

module.exports = router;
