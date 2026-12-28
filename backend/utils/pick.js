// Ne garde de req.body que les champs modifiables listés (évite d'écrire _id, createdAt… envoyés par le client)
function pick(body, fields) {
  const out = {};
  for (const field of fields) {
    if (body && body[field] !== undefined) out[field] = body[field];
  }
  return out;
}

const CLIENT_FIELDS = ['nom', 'prenom', 'adresse', 'tel', 'mobile', 'mobileLabel', 'autresMobiles', 'email', 'commentaire', 'archive', 'smsMode'];
const ANIMAL_FIELDS = ['nom', 'espece', 'race', 'taille', 'couleur', 'comportement', 'dateNaissance', 'activiteDefault', 'decede', 'tarif', 'clientId'];
const APPOINTMENT_FIELDS = ['animalId', 'title', 'start', 'end', 'comment', 'tarif', 'highlight'];

// Noms des champs réellement modifiés d'un document, à lire avant save() ; sert au journal
const changedFields = (doc) => [...new Set(doc.modifiedPaths().map((path) => path.split('.')[0]))].filter((path) => path !== 'updatedAt');

module.exports = { pick, changedFields, CLIENT_FIELDS, ANIMAL_FIELDS, APPOINTMENT_FIELDS };
