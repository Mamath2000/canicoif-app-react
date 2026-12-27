// Cleans the phone numbers of the clients. Shows what would change, and writes only with --apply.
//   node scripts/normalize-phones.js               dry run
//   node scripts/normalize-phones.js --apply       writes the changes
//   node scripts/normalize-phones.js --national    back to 06… numbers, before a return to version 2 (dry run, or with --apply)
// A mobile field that is cleared or replaced is first copied to the comment of the client.
// Only counts and client identifiers are printed, never a name nor a whole number.
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const Client = require('../models/Client');
const { phoneKind, toE164, toNational } = require('../utils/phone');

// Changes for a client: { reason, set }, or { reason } alone when somebody has to look at it, or null
// The comment of the client, followed by what the mobile field contained, so that nothing is lost
function keepInComment(comment, mobile) {
  const old = mobile.trim();
  if (!old) return {};
  return { commentaire: [comment?.trimEnd(), `Ancien mobile : ${old}`].filter(Boolean).join('\n') };
}

function cleanUp({ mobile = '', tel = '', commentaire = '' }) {
  const kind = phoneKind(mobile);
  const telIsMobile = phoneKind(tel) === 'mobile';
  if (kind === 'mobile') return toE164(mobile) === mobile ? null : { reason: 'mobile mis au format international', set: { mobile: toE164(mobile) } };
  if (kind === 'landline') {
    if (!tel || toE164(tel) === toE164(mobile)) return { reason: 'fixe saisi comme mobile, déplacé', set: { mobile: '', tel: toNational(toE164(mobile)) } };
    if (telIsMobile) return { reason: 'mobile et fixe inversés, échangés', set: { mobile: toE164(tel), tel: toNational(toE164(mobile)) } };
    return { reason: 'À VOIR : deux numéros fixes' };
  }
  if (kind === 'missing' || (kind === 'invalid' && mobile.replace(/\D/g, '').length < 4)) {
    if (telIsMobile) return { reason: 'mobile repris du champ fixe', set: { mobile: toE164(tel), ...keepInComment(commentaire, mobile) } };
    return mobile ? { reason: 'mobile vide de sens, effacé', set: { mobile: '', ...keepInComment(commentaire, mobile) } } : null;
  }
  return { reason: kind === 'foreign' ? 'À VOIR : numéro étranger, sans rappel SMS' : 'À VOIR : numéro invalide' };
}

const toNationalForm = ({ mobile }) => (mobile && toNational(mobile) !== mobile ? { reason: 'mobile remis au format national', set: { mobile: toNational(mobile) } } : null);

async function normalizePhones({ apply = false, national = false } = {}) {
  const report = {};
  const clients = await Client.find().select('mobile tel commentaire').lean();
  for (const client of clients) {
    const change = (national ? toNationalForm : cleanUp)(client);
    if (!change) continue;
    (report[change.reason] ||= []).push(String(client._id));
    // The date of the last change of the record stays as it is
    if (apply && change.set) await Client.updateOne({ _id: client._id }, { $set: change.set }, { timestamps: false });
  }
  return { total: clients.length, report };
}

module.exports = { cleanUp, normalizePhones };

if (require.main === module) {
  const options = { apply: process.argv.includes('--apply'), national: process.argv.includes('--national') };
  (async () => {
    await mongoose.connect(process.env.MONGO_URI);
    const { total, report } = await normalizePhones(options);
    console.log(`${total} clients lus. ${options.apply ? 'Changements ÉCRITS' : 'Simulation, rien n\'est écrit (--apply pour écrire)'} :`);
    for (const [reason, ids] of Object.entries(report)) console.log(`- ${reason} : ${ids.length}${reason.startsWith('À VOIR') ? ` (${ids.slice(0, 50).join(', ')})` : ''}`);
    await mongoose.disconnect();
  })().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
