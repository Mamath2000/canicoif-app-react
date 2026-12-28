const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();
const Client = require('../models/Client');
const Appointment = require('../models/Appointment'); // ou le nom de ton modèle
const Animal = require('../models/Animal'); // à ajouter en haut
const { pick, changedFields, CLIENT_FIELDS } = require('../utils/pick');
const { audit } = require('../utils/audit');
const { createOnce } = require('../utils/createOnce');
const { searchRegex, phoneSearchText, phoneRegex, compactPhone } = require('../utils/text');
const { mobileFields, withPhone } = require('../utils/phone');
const { findSimilar } = require('../utils/findSimilar');
const { mergeClients } = require('../utils/mergeClients');
const GlobalSettings = require('../models/GlobalSettings');
const Reminder = require('../models/Reminder');

// Champs écrits par l'API ; numéros sans séparateurs, mobiles au format international (+336…) pour les SMS
function clientFields(body) {
  const fields = mobileFields(pick(body, CLIENT_FIELDS));
  if ('tel' in fields) fields.tel = compactPhone(fields.tel);
  return fields;
}

const clientName = (client) => [client.prenom, client.nom].filter(Boolean).join(' ');

const CLIENTS_LIMIT = parseInt(process.env.CLIENTS_LIMIT, 10) || 15;

// Lire tous les clients
router.get("/", async (req, res) => {
  const query = {};
  let clientIdsFromAnimal = null;

  // 1. Si filtre animal, cherche les animaux correspondants et récupère leurs clientId
  if (req.query.animal) {
    const animaux = await Animal.find({ nom: searchRegex(req.query.animal) }, "clientId").lean();
    clientIdsFromAnimal = animaux.map(a => a.clientId);
    if (clientIdsFromAnimal.length === 0) {
      // Aucun animal trouvé, donc aucun client à retourner
      return res.json([]);
    }
    query._id = { $in: clientIdsFromAnimal };
  }

  if (req.query.nom) query.nom = searchRegex(req.query.nom);
  if (req.query.tel) {
    const phone = phoneRegex(String(req.query.tel)) || searchRegex(phoneSearchText(req.query.tel));
    Object.assign(query, withPhone(phone));
  }

  // Filtrage sur l'archivage (nouvelle logique : exclureArchives comme pour animaux)
  // Si exclureArchives est true (par défaut), on exclut les archivés
  // Si exclureArchives est false, on retourne tout
  if (req.query.exclureArchives === undefined || req.query.exclureArchives === "true" || req.query.exclureArchives === true) {
    query.archive = { $ne: true };
  }
  // Si exclureArchives est "false" ou false, on ne filtre pas

  try {
    const clients = await Client.find(query)
      .sort({ nom: 1 }) // Trie par nom de client (ordre alphabétique)
      .limit(CLIENTS_LIMIT)
      .lean();

    // Ajout : si withAnimaux=true, on ajoute les animaux à chaque client
    if (req.query.withAnimaux === "true") {
      const clientIds = clients.map(c => c._id);
      const animaux = await Animal.find({ clientId: { $in: clientIds } }).lean();
      const animauxByClient = {};
      animaux.forEach(a => {
        const cid = String(a.clientId);
        if (!animauxByClient[cid]) animauxByClient[cid] = [];
        animauxByClient[cid].push(a);
      });
      const clientsWithAnimaux = clients.map(c => ({
        ...c,
        animaux: animauxByClient[String(c._id)] || []
      }));
      return res.json(clientsWithAnimaux);
    }

    res.json(clients);
  } catch (err) {
    res.status(500).json({ error: "Erreur lors de la recherche" });
  }
});

// Créer un client
router.post("/", async (req, res) => {
  try {
    const { document: client, created } = await createOnce(Client, req.body._id, {
      smsMode: (await GlobalSettings.read()).smsDefaultMode, ...clientFields(req.body),
    });
    if (created) await audit(req, 'client.create', { targetId: client._id, target: clientName(client) });
    res.status(201).json(client);
  } catch (err) {
    res.status(400).json({ error: err.message });  
  }  
});  

// Lire un client par ID (+ animaux si demandé)
router.get("/:id", async (req, res) => {
  try {
    const client = await Client.findById(req.params.id);
    if (!client) return res.status(404).json({ error: "Client non trouvé" });

    // Si le flag withAnimaux=true est présent, on ajoute les animaux
    if (req.query.withAnimaux === "true") {
      let animaux = await Animal.find({ clientId: client._id }).lean();

      // Si le flag withAppointments=true est aussi présent, on ajoute les rendez-vous à chaque animal
      if (req.query.withAppointments === "true") {
        const animalIds = Array.isArray(animaux) ? (animaux || []).map(a => a._id) : [];
        const appointments = await Appointment.find({ animalId: { $in: animalIds } }).lean();

        // On ajoute les appointments à chaque animal
        animaux = Array.isArray(animaux)
          ? animaux.map(animal => ({
              ...animal,
              appointments: Array.isArray(appointments)
                ? appointments.filter(rdv => String(rdv.animalId) === String(animal._id))
                : []
            }))
          : [];
      }

      return res.json({ ...client.toObject(), animaux: Array.isArray(animaux) ? animaux : [] });
    }

    res.json(client);
  } catch (err) {
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// Clients that may be duplicates of this one, and those a user confirmed are not (distinct)
router.get("/:id/similar", async (req, res) => {
  const client = await Client.findById(req.params.id).lean();
  if (!client) return res.status(404).json({ error: "Client non trouvé" });
  res.json({
    clients: await findSimilar({
      nom: client.nom,
      animals: await Animal.find({ clientId: client._id }).distinct('nom'),
      numbers: [client.mobile, client.tel, ...(client.autresMobiles || []).map(({ numero }) => numero)],
      excluded: [client._id, ...(client.nonDoublons || [])],
    }),
    distinct: await Client.find({ _id: { $in: client.nonDoublons || [] } }).select('nom prenom').sort({ nom: 1, prenom: 1 }).lean(),
  });
});

// These two clients are not duplicates (PUT), or may be after all (DELETE). Known by both; the date of their last change stays as it is.
const setDistinct = (operator, action) => async (req, res) => {
  const { id, other } = req.params;
  const clients = await Client.find({ _id: { $in: [id, other] } }).select('nom prenom').lean();
  if (clients.length !== 2) return res.status(404).json({ error: "Client non trouvé" });
  const [one, two] = clients;
  await Client.bulkWrite([[one, two], [two, one]].map(([a, b]) => ({
    updateOne: { filter: { _id: a._id }, update: { [operator]: { nonDoublons: b._id } }, timestamps: false },
  })));
  await audit(req, action, { targetId: id, target: [one, two].map(clientName).join(' / ') });
  res.json({ success: true });
};
router.put("/:id/distinct/:other", setDistinct('$addToSet', 'client.distinct'));
router.delete("/:id/distinct/:other", setDistinct('$pull', 'client.distinct-undo'));

// Merges another client into this one, then deletes it. client: final values ; sameAnimals: [{ animals: [one of this client, one of the other], decede }]
router.post("/:id/merge", async (req, res) => {
  const { other, client: values, sameAnimals = [] } = req.body || {};
  if (!mongoose.isValidObjectId(other) || other === req.params.id || !Array.isArray(sameAnimals) || !sameAnimals.every((pair) => Array.isArray(pair?.animals) && pair.animals.length === 2)) {
    return res.status(400).json({ error: "Requête invalide" });
  }
  const [kept, merged] = await Promise.all([Client.findById(req.params.id), Client.findById(other)]);
  if (!kept || !merged) return res.status(404).json({ error: "Client non trouvé" });
  const target = [kept, merged].map(clientName).join(' / ');
  try {
    await mergeClients({ kept, merged, fields: clientFields(values), pairs: sameAnimals, username: req.user.username });
  } catch (err) {
    console.error('Fusion :', err.message);
    return res.status(400).json({ error: err.message });
  }
  await audit(req, 'client.merge', { targetId: kept._id, target });
  res.json(kept);
});

// Modifier un client
router.put("/:id", async (req, res) => {
  try {
    const client = await Client.findById(req.params.id);
    if (!client) return res.status(404).json({ error: "Client non trouvé" });
    client.set(clientFields(req.body));
    const fields = changedFields(client);
    await client.save({ validateModifiedOnly: true }); // d'anciennes fiches peuvent être incomplètes
    if (fields.length) await audit(req, 'client.update', { targetId: client._id, target: clientName(client), fields });
    res.json(client);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Supprimer un client
router.delete("/:id", async (req, res) => {
  const client = await Client.findByIdAndDelete(req.params.id);
  if (!client) return res.status(404).json({ error: "Client non trouvé" });
  await Reminder.deleteMany({ clientId: client._id }); // numbers and messages
  await Client.updateMany({ nonDoublons: client._id }, { $pull: { nonDoublons: client._id } }, { timestamps: false });
  await audit(req, 'client.delete', { targetId: client._id, target: clientName(client) });
  res.json({ message: "Client supprimé" });
});

module.exports = router;