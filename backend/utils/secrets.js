// Encryption of the TOTP secrets and keyed digest of the recovery codes.
// The key only exists in the environment (TOTP_ENC_KEY): a database dump is useless without it.
const crypto = require('crypto');

const KEY_FORMAT = /^[0-9a-f]{64}$/i;

function masterKey() {
  const hex = process.env.TOTP_ENC_KEY;
  if (!hex) return null;
  if (!KEY_FORMAT.test(hex)) throw new Error('TOTP_ENC_KEY invalide : 64 caractères hexadécimaux attendus (openssl rand -hex 32)');
  return Buffer.from(hex, 'hex');
}

const isConfigured = () => masterKey() !== null;

function derive(purpose) {
  const key = masterKey();
  if (!key) throw new Error('TOTP_ENC_KEY manquante');
  return Buffer.from(crypto.hkdfSync('sha256', key, '', `canicoif-${purpose}`, 32));
}

// The context (account id) is authenticated: a value copied to another account cannot be decrypted
function encrypt(text, context) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', derive('totp'), iv).setAAD(Buffer.from(String(context)));
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return ['v1', iv, cipher.getAuthTag(), data].map((part) => (typeof part === 'string' ? part : part.toString('base64url'))).join('.');
}

function decrypt(value, context) {
  const [version, iv, tag, data] = String(value).split('.');
  if (version !== 'v1') throw new Error('Format de secret inconnu');
  const [ivBytes, tagBytes, dataBytes] = [iv, tag, data].map((part) => Buffer.from(part, 'base64url'));
  if (tagBytes.length !== 16) throw new Error('Secret altéré');
  const decipher = crypto.createDecipheriv('aes-256-gcm', derive('totp'), ivBytes).setAAD(Buffer.from(String(context)));
  decipher.setAuthTag(tagBytes);
  return Buffer.concat([decipher.update(dataBytes), decipher.final()]).toString('utf8');
}

const keyedDigest = (text) => crypto.createHmac('sha256', derive('recovery')).update(text).digest('base64url');

module.exports = { isConfigured, encrypt, decrypt, keyedDigest };
