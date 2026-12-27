// Creates the "admin" account, or gives back access to it: new password, two-factor authentication removed
const mongoose = require('mongoose');
const crypto = require('crypto');
const User = require('./models/User');
const { hashPassword } = require('./utils/password');
const { revokeAccess } = require('./utils/sessions');
const { audit } = require('./utils/audit');
require('dotenv').config();

const ADMIN_USERNAME = 'admin';
const PASSWORD_LENGTH = 16;

function generateRandomPassword(length) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from({ length }, () => chars[crypto.randomInt(chars.length)]).join('');
}

async function main() {
  await mongoose.connect(process.env.MONGO_URI);
  const password = generateRandomPassword(PASSWORD_LENGTH);
  const passwordHash = await hashPassword(password);
  const admin = await User.findOne({ username: ADMIN_USERNAME });
  if (!admin) {
    await User.create({ username: ADMIN_USERNAME, passwordHash, role: 'admin' });
    console.log('Mot de passe admin généré :', password);
  } else {
    await User.updateOne({ _id: admin._id }, {
      $set: { passwordHash, resetFlag: false, tempPasswordHash: null },
      $unset: { totp: 1, recoveryCodes: 1 },
    });
    await revokeAccess(admin._id, { passkeys: true });
    console.log('Mot de passe admin réinitialisé :', password);
    console.log('Double authentification, clés d\'accès, appareils de confiance et sessions du compte supprimés.');
  }
  await audit({ ip: 'serveur' }, 'user.init-admin', { user: { username: 'serveur' }, target: ADMIN_USERNAME });
  console.log('Notez-le, il ne sera plus affiché.');
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
