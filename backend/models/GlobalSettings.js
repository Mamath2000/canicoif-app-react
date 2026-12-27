const mongoose = require('mongoose');

const GlobalSettingsSchema = new mongoose.Schema({
  showStatsFlag: { type: Boolean, default: false },
  // Two-factor authentication: required for all accounts, and how long a device stays trusted
  require2fa: { type: Boolean },
  trustedDeviceDays: { type: Number, min: 1, max: 90 },
  // Name and phone number of the shop, for the messages to the clients
  salonName: { type: String },
  salonPhone: { type: String },
});

const DEFAULTS = { showStatsFlag: false, require2fa: false, trustedDeviceDays: 30, salonName: 'Canicoif', salonPhone: '' };

// Settings with the default value of the fields that were never saved
GlobalSettingsSchema.statics.read = async function read() {
  const saved = await this.findOne().lean();
  return Object.fromEntries(Object.entries(DEFAULTS).map(([key, value]) => [key, saved?.[key] ?? value]));
};

module.exports = mongoose.model('GlobalSettings', GlobalSettingsSchema);
