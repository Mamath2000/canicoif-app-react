const bcrypt = require('bcrypt');

const MIN_LENGTH = 12;
const MAX_BYTES = 72; // bcrypt ignores what comes after

// Error message (French, shown to the user), or null when the password is acceptable
function passwordError(password) {
  if (typeof password !== 'string' || password.length < MIN_LENGTH) {
    return `Le mot de passe doit contenir au moins ${MIN_LENGTH} caractères.`;
  }
  if (Buffer.byteLength(password) > MAX_BYTES) return 'Le mot de passe est trop long (72 octets au plus).';
  return null;
}

// Same cost as a real check, so that the answer time does not tell whether a hash exists
const DUMMY_HASH = bcrypt.hashSync('no-account', 10);
async function verifyPassword(password, hash) {
  const match = await bcrypt.compare(password, hash || DUMMY_HASH);
  return Boolean(hash) && match;
}

const hashPassword = (password) => bcrypt.hash(password, 10);

module.exports = { MIN_LENGTH, passwordError, verifyPassword, hashPassword };
