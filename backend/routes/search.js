// Searches: clients with their animals, and animals with their client
const express = require('express');
const Client = require('../models/Client');
const Animal = require('../models/Animal');
const { looseRegex, phoneRegex, phoneSearchText, searchRegex } = require('../utils/text');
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

const textOf = (value) => String(value || '').trim().slice(0, 100);
const wordsOf = (value) => textOf(value).split(/\s+/).filter(Boolean).slice(0, 6);
const pageOf = (value) => Math.max(1, parseInt(value, 10) || 1);
const paginate = (find, page) => find.collation({ locale: 'fr' }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean();

// Clients. ?q= words on anything, all required ; nom= ; animal= ; tel= ; archives=true and decedes=true to include them ; page=
router.get('/', async (req, res) => {
  const text = textOf(req.query.q);
  const page = pageOf(req.query.page);
  const animalFilter = req.query.decedes === 'true' ? {} : { decede: { $ne: true } };

  const phone = phoneRegex(text);
  const terms = phone ? [text] : text.split(/\s+/).filter(Boolean).slice(0, 6);
  const conditions = await Promise.all(terms.map(async (term) => ({ _id: { $in: await clientsMatching(term, phone, animalFilter) } })));
  for (const word of wordsOf(req.query.nom).map(looseRegex)) conditions.push({ $or: [{ nom: word }, { prenom: word }] });
  for (const word of wordsOf(req.query.animal).map(looseRegex)) conditions.push({ _id: { $in: await Animal.find({ ...animalFilter, nom: word }).distinct('clientId') } });
  const tel = textOf(req.query.tel);
  if (tel) {
    const number = phoneRegex(tel) || searchRegex(phoneSearchText(tel));
    conditions.push({ $or: [{ mobile: number }, { tel: number }] });
  }
  if (req.query.archives !== 'true') conditions.push({ archive: { $ne: true } });
  const query = conditions.length ? { $and: conditions } : {};

  const [total, clients] = await Promise.all([
    Client.countDocuments(query),
    paginate(Client.find(query).sort({ nom: 1, prenom: 1, _id: 1 }), page),
  ]);
  const animals = await Animal.find({ ...animalFilter, clientId: { $in: clients.map((c) => c._id) } }).sort({ decede: 1, nom: 1 }).lean();
  res.json({
    total,
    totalPages: Math.ceil(total / PAGE_SIZE),
    clients: clients.map((client) => ({ ...client, animaux: animals.filter((a) => String(a.clientId) === String(client._id)) })),
  });
});

// Animals. ?nom= ; race= ; espece= ; archives=true and decedes=true to include them ; page=
router.get('/animals', async (req, res) => {
  const page = pageOf(req.query.page);
  const conditions = [];
  for (const key of ['nom', 'race']) for (const word of wordsOf(req.query[key])) conditions.push({ [key]: looseRegex(word) });
  const espece = textOf(req.query.espece);
  if (espece) conditions.push({ espece });
  if (req.query.decedes !== 'true') conditions.push({ decede: { $ne: true } });
  if (req.query.archives !== 'true') conditions.push({ clientId: { $nin: await Client.find({ archive: true }).distinct('_id') } });
  const query = conditions.length ? { $and: conditions } : {};

  const [total, animals] = await Promise.all([
    Animal.countDocuments(query),
    paginate(Animal.find(query).sort({ nom: 1, _id: 1 }).populate('clientId', 'nom prenom mobile tel archive'), page),
  ]);
  res.json({
    total,
    totalPages: Math.ceil(total / PAGE_SIZE),
    animals: animals.map(({ clientId, ...animal }) => ({ ...animal, clientId: clientId?._id, client: clientId })),
  });
});

module.exports = router;
