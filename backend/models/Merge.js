const mongoose = require('mongoose');

const RETENTION_DAYS = 365;
const { Mixed } = mongoose.Schema.Types;

// Copy of everything a merge of two clients changes or deletes, as it was before: allows to go back by hand
module.exports = mongoose.model('Merge', new mongoose.Schema({
  at: { type: Date, required: true, index: { expireAfterSeconds: RETENTION_DAYS * 86400 } },
  username: String,
  keptId: { type: mongoose.Schema.Types.ObjectId, required: true },
  mergedId: { type: mongoose.Schema.Types.ObjectId, required: true },
  clients: [Mixed],
  animals: [Mixed],
  // _id, animalId and title of the appointments of the animals joined in one
  appointments: [Mixed],
  reminders: [Mixed],
}, { versionKey: false }));
