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
  // Main mobile: called first, and the only one that receives the SMS reminders
  mobile: String,
  mobileLabel: String, // "M.", "Mme"… empty: "Mobile 1"
  // No default: a client without other mobiles has no such field
  autresMobiles: { type: [{ _id: false, label: String, numero: { type: String, required: true } }], default: undefined },
  email: String,
  commentaire: String,
  // SMS reminders: automatic, on demand (also when missing) or never
  smsMode: { type: String, enum: ['auto', 'demand', 'never'] },
  // Clients that look like this one but are not duplicates, as decided by a user. Written on both clients.
  nonDoublons: { type: [mongoose.Schema.Types.ObjectId], default: undefined },
  archive: { type: Boolean, default: false } // <-- Ajout du flag archive
}, { timestamps: true });

// Index : tri / recherche par nom
ClientSchema.index({ nom: 1 });

module.exports = mongoose.model("Client", ClientSchema);