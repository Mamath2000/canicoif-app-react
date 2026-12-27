const mongoose = require('mongoose');

// Device on which the TOTP code is not asked again for some time
const trustedDeviceSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  createdAt: { type: Date, required: true },
  lastUsedAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  device: String,
}, { versionKey: false });

module.exports = mongoose.model('TrustedDevice', trustedDeviceSchema);
