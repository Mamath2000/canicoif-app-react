const express = require('express');
const GlobalSettings = require('../models/GlobalSettings');
const { monthUsage } = require('../sms/reminders');
const router = express.Router();

// GET /api/banner
router.get('/', async (req, res) => {
  // The monthly limit of SMS blocks the reminders: the admins see it on every page
  const smsCapReached = req.user.role === 'admin' && await monthUsage() >= (await GlobalSettings.read()).smsMonthlyCap;
  res.json({ testBanner: process.env.TEST_BANNER === 'true', smsCapReached });
});

module.exports = router;
