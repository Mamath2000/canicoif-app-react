const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  // Name shown in the application ; missing: the username is shown
  name: { type: String },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['admin', 'user'], default: 'user' },
  // Statistics visible or not ; missing: see utils/statsAccess.js
  statsAccess: { type: Boolean },
  resetFlag: { type: Boolean, default: false },
  tempPasswordHash: { type: String, default: null },
  // Temporary code: end of validity and number of failed attempts
  tempPasswordExpiresAt: { type: Date },
  tempPasswordAttempts: { type: Number },
  // Two-factor authentication: encrypted secrets (utils/secrets.js), last time step used
  totp: {
    type: new mongoose.Schema({ secret: String, pendingSecret: String, enabledAt: Date, lastStep: Number }, { _id: false }),
    default: undefined,
  },
  // Keyed digests of the unused recovery codes
  recoveryCodes: { type: [String], default: undefined },
});

module.exports = mongoose.model('User', userSchema);
