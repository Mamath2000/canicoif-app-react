const express = require('express');
const AuditLog = require('../models/AuditLog');
const { isAdmin } = require('../middleware/auth');
const { escapeRegex } = require('../utils/text');
const router = express.Router();

const PAGE_SIZE = 50;

// Newest first. type: beginning of the action name ("login", "client"…); username: exact name.
router.get('/', isAdmin, async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const query = {};
  if (req.query.type) query.action = new RegExp(`^${escapeRegex(req.query.type)}\\.`);
  if (req.query.username) query.username = String(req.query.username);
  const [entries, total] = await Promise.all([
    AuditLog.find(query).sort({ at: -1, _id: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
    AuditLog.countDocuments(query),
  ]);
  res.json({ entries, page, total, totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)) });
});

module.exports = router;
