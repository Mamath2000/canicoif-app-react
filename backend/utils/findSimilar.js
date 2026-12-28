const Client = require('../models/Client');
const Animal = require('../models/Animal');
const { withPhone, toE164, toNational } = require('./phone');
const { similarName, similarRead, readName } = require('./similar');

const MAX_SIMILAR = 10;
// A number that more clients have identifies nobody: placeholder, or copy of the database where all the mobiles are the same
const MAX_SHARED = 5;
// Whole numbers, in one form
const comparable = (numbers) => numbers.filter(Boolean).map(toE164).filter((number) => number.replace(/\D/g, '').length >= 9);

// Clients that may be the same as the one described: { nom, animals: names, numbers }. Archived clients and dead animals count too.
// A client is close if it has one of the numbers, or if both its name and one of its animals are close: many clients have close
// names, few of them have close animals too. The breed does not count: a false alert is set aside in one click, a missed duplicate is never seen. excluded: identifiers of clients and animals to leave out.
// Returned with their animals, samePhone, and similar: the close animals, own being the name it was compared with.
async function findSimilar({ nom, animals = [], numbers = [], excluded = [] }) {
  const _id = { $nin: excluded };
  const phones = comparable(numbers);
  const owners = await Promise.all([...new Set(phones)].map((number) => Client.find({ _id, ...withPhone({ $in: [number, toNational(number)] }) }).distinct('_id')));
  const samePhone = [...new Set(owners.filter((ids) => ids.length <= MAX_SHARED).flat().map(String))];
  const sameName = nom && animals.length
    ? (await Client.find({ _id }).select('nom').lean()).filter((client) => similarName(client.nom, nom)).map((client) => String(client._id))
    : [];
  if (!samePhone.length && !sameName.length) return [];

  const found = await Animal.find({ _id, clientId: { $in: [...samePhone, ...sameName] } }).sort({ decede: 1, nom: 1 }).lean();
  const similar = Map.groupBy(
    found.map(({ _id: id, clientId, nom: name, decede }) => ({ _id: id, clientId: String(clientId), nom: name, decede, own: animals.find((own) => similarName(own, name)) })).filter(({ own }) => own),
    ({ clientId }) => clientId,
  );
  const clients = await Client.find({ _id: { $in: [...samePhone, ...similar.keys()] } }).select('nom prenom mobile tel archive').lean();
  // Most likely first: same number and close animal, then the clients still active
  const score = (client) => Number(client.samePhone) * 2 + Number(client.similar.length > 0) * 2 + Number(!client.archive);
  return clients
    .map((client) => ({
      ...client,
      samePhone: samePhone.includes(String(client._id)),
      similar: similar.get(String(client._id)) || [],
      animaux: found.filter((a) => String(a.clientId) === String(client._id)),
    }))
    .sort((a, b) => score(b) - score(a) || a.nom.localeCompare(b.nom, 'fr'))
    .slice(0, MAX_SIMILAR);
}

// Identifiers of all the clients for which findSimilar would find somebody, pairs set aside left out
async function duplicateIds() {
  const [clients, animals] = await Promise.all([
    Client.find().select('nom mobile tel autresMobiles nonDoublons').lean(),
    Animal.find().select('nom clientId').lean(),
  ]);
  const animalsOf = Map.groupBy(animals, (a) => String(a.clientId));
  const files = clients.map((client) => ({
    _id: client._id,
    name: readName(client.nom),
    animals: (animalsOf.get(String(client._id)) || []).map((a) => readName(a.nom)),
    phones: comparable([client.mobile, client.tel, ...(client.autresMobiles || []).map(({ numero }) => numero)]),
    distinct: (client.nonDoublons || []).map(String),
  }));
  const shared = new Map();
  for (const { phones } of files) for (const number of new Set(phones)) shared.set(number, (shared.get(number) || 0) + 1);
  for (const file of files) file.phones = file.phones.filter((number) => shared.get(number) <= MAX_SHARED + 1); // itself and the others
  const found = new Set();
  files.forEach((one, i) => {
    for (let j = i + 1; j < files.length; j++) {
      const two = files[j];
      const alike = one.phones.some((number) => two.phones.includes(number))
        || (similarRead(one.name, two.name) && one.animals.some((a) => two.animals.some((b) => similarRead(a, b))));
      if (alike && !one.distinct.includes(String(two._id))) found.add(one._id).add(two._id);
    }
  });
  return [...found];
}

module.exports = { findSimilar, duplicateIds };
