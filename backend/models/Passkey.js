const mongoose = require('mongoose');

const passkeySchema = new mongoose.Schema({
  credentialId: { type: String, required: true, unique: true },
  publicKey: { type: Buffer, required: true },
  counter: { type: Number, required: true },
  transports: [String],
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  name: { type: String, required: true },
  createdAt: { type: Date, required: true },
  lastUsedAt: Date,
}, { versionKey: false });

module.exports = mongoose.model('Passkey', passkeySchema);
