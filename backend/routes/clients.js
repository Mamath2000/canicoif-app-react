const express = require("express");
const router = express.Router();
const Client = require('../models/Client');
const Appointment = require('../models/Appointment'); // ou le nom de ton modèle
const Animal = require('../models/Animal'); // à ajouter en haut
const { pick, changedFields, CLIENT_FIELDS } = require('../utils/pick');
const { audit } = require('../utils/audit');
const { createOnce } = require('../utils/createOnce');
const { searchRegex, phoneSearchText, phoneRegex, compactPhone } = require('../utils/text');
const { toE164 } = require('../utils/phone');
const GlobalSettings = require('../models/GlobalSettings');
const Reminder = require('../models/Reminder');

// Champs écrits par l'API ; numéros sans séparateurs, mobile au format international (+336…) pour les SMS
function clientFields(body) {
  const fields = pick(body, CLIENT_FIELDS);
  if ('tel' in fields) fields.tel = compactPhone(fields.tel);
  if ('mobile' in fields) fields.mobile = toE164(fields.mobile);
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
    query.$or = [{ tel: phone }, { mobile: phone }];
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
  await audit(req, 'client.delete', { targetId: client._id, target: clientName(client) });
  res.json({ message: "Client supprimé" });
});

module.exports = router;