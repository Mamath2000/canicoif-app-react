// Global search: clients with their animals, by name, breed or phone number
const express = require('express');
const Client = require('../models/Client');
const Animal = require('../models/Animal');
const { looseRegex, phoneRegex } = require('../utils/text');
const router = express.Router();

const PAGE_SIZE = 30;

// Clients matching one word, on their own fields or through one of their animals
async function clientsMatching(term, phone, animalFilter) {
  if (phone) return Client.find({ $or: [{ mobile: phone }, { tel: phone }] }).distinct('_id');
  const word = looseRegex(term);
  const [own, viaAnimals] = await Promise.all([
    Client.find({ $or: [{ nom: word }, { prenom: word }] }).distinct('_id'),
    Animal.find({ ...animalFilter, $or: [{ nom: word }, { race: word }] }).distinct('clientId'),
  ]);
  return [...own, ...viaAnimals];
}

// ?q= words, all required ; espece= ; archives=true and decedes=true to include them ; page=
router.get('/', async (req, res) => {
  const text = String(req.query.q || '').trim().slice(0, 100);
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const animalFilter = req.query.decedes === 'true' ? {} : { decede: { $ne: true } };

  const phone = phoneRegex(text);
  const terms = phone ? [text] : text.split(/\s+/).filter(Boolean).slice(0, 6);
  const conditions = await Promise.all(terms.map(async (term) => ({ _id: { $in: await clientsMatching(term, phone, animalFilter) } })));
  if (typeof req.query.espece === 'string' && req.query.espece) {
    conditions.push({ _id: { $in: await Animal.find({ ...animalFilter, espece: req.query.espece }).distinct('clientId') } });
  }
  if (req.query.archives !== 'true') conditions.push({ archive: { $ne: true } });
  const query = conditions.length ? { $and: conditions } : {};

  const [total, clients] = await Promise.all([
    Client.countDocuments(query),
    Client.find(query).collation({ locale: 'fr' }).sort({ nom: 1, prenom: 1, _id: 1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
  ]);
  const animals = await Animal.find({ ...animalFilter, clientId: { $in: clients.map((c) => c._id) } }).sort({ decede: 1, nom: 1 }).lean();
  res.json({
    total,
    totalPages: Math.ceil(total / PAGE_SIZE),
    clients: clients.map((client) => ({ ...client, animaux: animals.filter((a) => String(a.clientId) === String(client._id)) })),
  });
});

module.exports = router;
