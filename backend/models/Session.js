const mongoose = require('mongoose');

// Server-side session: the cookie holds a random token, the database only its digest
const sessionSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  // full: signed in; totp: second step pending; trust: code accepted, "trust this device?" pending; reset: new password pending; enroll: 2FA required but not set up yet
  stage: { type: String, enum: ['full', 'totp', 'trust', 'reset', 'enroll'], required: true },
  createdAt: { type: Date, required: true },
  lastSeenAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  ip: String,
  device: String,
}, { versionKey: false });

module.exports = mongoose.model('Session', sessionSchema);
