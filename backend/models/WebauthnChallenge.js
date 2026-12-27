const mongoose = require('mongoose');

// Challenge of a passkey ceremony: used once, within a few minutes
const challengeSchema = new mongoose.Schema({
  _id: String,
  purpose: { type: String, enum: ['login', 'register'], required: true },
  userId: mongoose.Schema.Types.ObjectId,
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
}, { versionKey: false });

module.exports = mongoose.model('WebauthnChallenge', challengeSchema);
