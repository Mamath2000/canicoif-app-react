const mongoose = require("mongoose");

const ClientSchema = new mongoose.Schema({
  nom: { type: String, required: true },
  prenom: { type: String },
  adresse: {
    rue: String,
    codePostal: String,
    ville: String
  },
  tel: String,
  mobile: String,
  email: String,
  commentaire: String,
  // SMS reminders: automatic, on demand (also when missing) or never
  smsMode: { type: String, enum: ['auto', 'demand', 'never'] },
  archive: { type: Boolean, default: false } // <-- Ajout du flag archive
}, { timestamps: true });

// Index : tri / recherche par nom
ClientSchema.index({ nom: 1 });

module.exports = mongoose.model("Client", ClientSchema);