const User = require('../models/User');
const secrets = require('./secrets');
const { providerError } = require('../sms/providers');

// Refuses to start rather than locking out, or silently exposing, the accounts that use two-factor authentication
async function checkConfiguration() {
  const invalidProvider = providerError();
  if (invalidProvider) throw new Error(invalidProvider);
  const configured = secrets.isConfigured(); // throws if the key is malformed
  const enrolled = await User.findOne({ 'totp.enabledAt': { $ne: null } });
  if (!enrolled) {
    if (!configured) console.warn('TOTP_ENC_KEY absente : la double authentification ne peut pas être activée (openssl rand -hex 32).');
    return;
  }
  if (!configured) throw new Error('TOTP_ENC_KEY manquante alors que des comptes utilisent la double authentification');
  try {
    secrets.decrypt(enrolled.totp.secret, enrolled._id);
  } catch {
    throw new Error('TOTP_ENC_KEY ne correspond pas à celle qui a chiffré les secrets de la base');
  }
}

module.exports = { checkConfiguration };
