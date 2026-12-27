const mongoose = require('mongoose');

const RETENTION_DAYS = 365;

const sendSchema = new mongoose.Schema({
  at: { type: Date, required: true },
  to: String,
  text: String,
  parts: Number,
  origin: { type: String, enum: ['auto', 'manual'] },
  username: String,
  provider: String,
  providerId: String,
  status: { type: String, enum: ['sent', 'delivered', 'failed'] },
  error: String,
}, { _id: false });

// One reminder per client and day: the identifier "<client>:<day>" is the lock against duplicates.
// It is written before the message leaves.
const reminderSchema = new mongoose.Schema({
  _id: String,
  clientId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  day: { type: String, required: true },
  // First appointment of the day, as told to the client
  start: { type: Date, required: true },
  // 'sending' while the provider is called. If it stays so, the server stopped meanwhile: the message may have left.
  status: { type: String, enum: ['sending', 'sent', 'delivered', 'failed'], required: true },
  lastAt: { type: Date, required: true, index: { expireAfterSeconds: RETENTION_DAYS * 86400 } },
  sends: [sendSchema],
}, { versionKey: false });

reminderSchema.index({ day: 1 });
reminderSchema.index({ 'sends.at': 1 });

const reminderId = (clientId, day) => `${clientId}:${day}`;

module.exports = mongoose.model('Reminder', reminderSchema);
module.exports.reminderId = reminderId;
