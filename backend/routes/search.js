// Searches: clients with their animals, and animals with their client
const express = require('express');
const Client = require('../models/Client');
const Animal = require('../models/Animal');
const { withPhone } = require('../utils/phone');
const { findSimilar, duplicateIds } = require('../utils/findSimilar');
const { looseRegex, startRegex, phoneRegex, phoneSearchText, searchRegex } = require('../utils/text');
const router = express.Router();

const PAGE_SIZE = 30;

// Clients matching one word, on their own fields or through one of their animals
async function clientsMatching(term, phone, animalFilter) {
  if (phone) return Client.find(withPhone(phone)).distinct('_id');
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

// One page of results, those for which `first` (an aggregation expression) is true ahead of the others
const paginate = (model, query, first, sort, page) => model.aggregate([
  { $match: query },
  { $addFields: { rank: { $cond: [first, 0, 1] } } },
  { $sort: { rank: 1, ...sort } },
  { $skip: (page - 1) * PAGE_SIZE },
  { $limit: PAGE_SIZE },
  { $project: { rank: 0 } },
]).collation({ locale: 'fr' });

// True when the name of the animal starts with one of these texts
const nameStartsWith = (texts) => ({ $or: texts.map((text) => ({ $regexMatch: { input: '$nom', regex: startRegex(text) } })) });

// Clients. ?q= words on anything, all required ; nom= ; animal= ; tel=  ; archives=true and decedes=true to include them ;
// doublons=true: possible duplicates only ; page=
// Listed first: clients whose name starts with the typed text, and owners of an animal whose name does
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
    conditions.push(withPhone(number));
  }
  if (req.query.archives !== 'true') conditions.push({ archive: { $ne: true } });
  if (req.query.doublons === 'true') conditions.push({ _id: { $in: await duplicateIds() } });
  const query = conditions.length ? { $and: conditions } : {};

  const words = phone ? [] : terms;
  const [clientStarts, animalStarts] = [req.query.nom, req.query.animal].map((value) => {
    const typed = wordsOf(value).join(' ');
    return (typed ? [...words, typed] : words).map(startRegex);
  });
  const owners = animalStarts.length
    ? await Animal.find({ ...animalFilter, $or: animalStarts.map((nom) => ({ nom })) }).distinct('clientId')
    : [];
  const first = { $or: [
    { $in: ['$_id', owners] },
    ...clientStarts.flatMap((regex) => ['$nom', '$prenom'].map((field) => ({ $regexMatch: { input: { $ifNull: [field, ''] }, regex } }))),
  ] };

  const [total, clients] = await Promise.all([
    Client.countDocuments(query),
    paginate(Client, query, first, { nom: 1, prenom: 1, _id: 1 }, page),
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

  // Names starting with the typed text come first: "rio" lists Rio before Erios
  const name = wordsOf(req.query.nom).join(' ');
  const [total, found] = await Promise.all([
    Animal.countDocuments(query),
    paginate(Animal, query, name ? nameStartsWith([name]) : false, { nom: 1, _id: 1 }, page),
  ]);
  const animals = await Animal.populate(found, { path: 'clientId', select: 'nom prenom mobile tel archive', options: { lean: true } });
  res.json({
    total,
    totalPages: Math.ceil(total / PAGE_SIZE),
    animals: animals.map(({ clientId, ...animal }) => ({ ...animal, clientId: clientId?._id, client: clientId })),
  });
});

const listOf = (value) => [value].flat().map(textOf).filter(Boolean).slice(0, 20);
const isId = (id) => /^[0-9a-f]{24}$/.test(id);

// Existing clients close to the record about to be created.
// ?nom= client ; animal= ; tel= (repeated) ; exclude= records being created (repeated) ; client= the one that receives the animal
router.get('/similar', async (req, res) => {
  const receiver = isId(textOf(req.query.client)) ? await Client.findById(textOf(req.query.client)).select('nonDoublons').lean() : null;
  res.json({
    clients: await findSimilar({
      nom: textOf(req.query.nom), animals: listOf(req.query.animal), numbers: listOf(req.query.tel),
      excluded: [...listOf(req.query.exclude).filter(isId), ...(receiver?.nonDoublons || [])],
    }),
  });
});

module.exports = router;
