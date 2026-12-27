const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['admin', 'user'], default: 'user' },
  resetFlag: { type: Boolean, default: false },
  tempPasswordHash: { type: String, default: null },
  // Temporary code: end of validity and number of failed attempts
  tempPasswordExpiresAt: { type: Date },
  tempPasswordAttempts: { type: Number },
  // Incremented to refuse the tokens already issued to this account
  tokenVersion: { type: Number },
});

module.exports = mongoose.model('User', userSchema);
