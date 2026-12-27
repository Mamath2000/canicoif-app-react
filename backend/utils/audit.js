const AuditLog = require('../models/AuditLog');

// Records an action. A failure is logged but never blocks the action itself.
async function audit(req, action, { user = req.user, targetId, target, fields } = {}) {
  try {
    await AuditLog.create({
      at: new Date(), action, ip: req.ip,
      userId: user?.id ?? user?._id, username: user?.username,
      targetId: targetId === undefined ? undefined : String(targetId), target, fields,
    });
  } catch (err) {
    console.error('Journal : écriture impossible', err.message);
  }
}

module.exports = { audit };
