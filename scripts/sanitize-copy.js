// mongosh script for a COPY of the production database (make db-pull, preprod refresh) — never run it on production.
// MOBILE (+336…/+337…) replaces every mobile of the clients ; landlines and e-mails are removed, and so are
// two-factor authentication, passkeys and sessions, that only work with the key of production.
const mobile = process.env.MOBILE;
if (!/^\+33[67]\d{8}$/.test(mobile)) throw new Error('MOBILE: French mobile in +33 form expected');

db.users.updateMany({}, { $unset: { totp: 1, recoveryCodes: 1 } });
for (const name of ['passkeys', 'trusteddevices', 'sessions', 'webauthnchallenges']) db[name].deleteMany({});
db.clients.updateMany({}, { $unset: { tel: 1, email: 1 } });
db.clients.updateMany({ mobile: { $nin: [null, ''] } }, { $set: { mobile } });
db.clients.updateMany({ 'autresMobiles.0': { $exists: true } }, { $set: { 'autresMobiles.$[].numero': mobile } });
db.reminders.updateMany({ 'sends.0': { $exists: true } }, { $set: { 'sends.$[].to': mobile } });

const left = db.clients.countDocuments({ $or: [{ tel: { $exists: true } }, { email: { $exists: true } }, { mobile: { $nin: [null, '', mobile] } }, { autresMobiles: { $elemMatch: { numero: { $ne: mobile } } } }] });
if (left) throw new Error(`${left} client(s) still with their own contact details`);
