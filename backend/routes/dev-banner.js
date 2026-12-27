const express = require('express');
const GlobalSettings = require('../models/GlobalSettings');
const { monthUsage } = require('../sms/reminders');
const router = express.Router();

// GET /api/banner
router.get('/', async (req, res) => {
  // The monthly limit of SMS blocks the reminders: the admins see it on every page
  const settings = req.user.role === 'admin' ? await GlobalSettings.read() : null;
  const smsCapReached = Boolean(settings?.smsEnabled) && await monthUsage() >= settings.smsMonthlyCap;
  res.json({ testBanner: process.env.TEST_BANNER === 'true', smsCapReached });
});

module.exports = router;
