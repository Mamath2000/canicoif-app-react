const mongoose = require('mongoose');

const RETENTION_DAYS = 365;

const auditLogSchema = new mongoose.Schema({
  at: { type: Date, required: true, index: { expireAfterSeconds: RETENTION_DAYS * 86400 } },
  action: { type: String, required: true },
  // Account behind the action; the name is kept because the account may be deleted later
  userId: mongoose.Schema.Types.ObjectId,
  username: String,
  ip: String,
  // Object of the action: id and readable name
  targetId: String,
  target: String,
  // Names of the changed fields, never their values
  fields: { type: [String], default: undefined },
}, { versionKey: false });

module.exports = mongoose.model('AuditLog', auditLogSchema);
