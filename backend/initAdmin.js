const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const User = require('./models/User');
require('dotenv').config();

const ADMIN_USERNAME = 'admin';
const PASSWORD_LENGTH = 16;

function generateRandomPassword(length) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += chars.charAt(crypto.randomInt(chars.length));
  }
  return password;
}

async function createAdminIfNotExists() {
  await mongoose.connect(process.env.MONGO_URI);
  const admin = await User.findOne({ username: ADMIN_USERNAME });
  const password = generateRandomPassword(PASSWORD_LENGTH);
  const passwordHash = await bcrypt.hash(password, 10);
  if (!admin) {
    await User.create({ username: ADMIN_USERNAME, passwordHash, role: 'admin' });
    console.log('Mot de passe admin généré :', password);
    console.log('Notez-le, il ne sera plus affiché.');
  } else {
    // Réinitialisation complète : code temporaire éventuel annulé, sessions en cours refusées
    await User.updateOne({ _id: admin._id }, {
      $set: { passwordHash, resetFlag: false, tempPasswordHash: null },
      $inc: { tokenVersion: 1 },
    });
    console.log('Mot de passe admin réinitialisé :', password);
    console.log('Notez-le, il ne sera plus affiché.');
  }
  await mongoose.disconnect();
}

createAdminIfNotExists();
