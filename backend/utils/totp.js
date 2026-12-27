const crypto = require('crypto');
const { TOTP, Secret } = require('otpauth');
const QRCode = require('qrcode');
const User = require('../models/User');
const secrets = require('./secrets');

const PERIOD = 30;
const RECOVERY_CODES = 10;
// No 0/O or 1/I: these codes are copied by hand
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const build = (secret, label) => new TOTP({ issuer: 'Canicoif', label, secret: Secret.fromBase32(secret), digits: 6, period: PERIOD });
const newSecret = () => new Secret({ size: 20 }).base32;

async function enrolmentData(secret, username) {
  const uri = build(secret, username).toString();
  return { secret, qrCode: await QRCode.toDataURL(uri, { margin: 1, width: 240 }) };
}

// Time step of a valid code (one step of clock drift accepted on each side), or null
function matchingStep(secret, code, now = Date.now()) {
  const digits = typeof code === 'string' ? code.replace(/\s/g, '') : '';
  if (!/^\d{6}$/.test(digits)) return null;
  const delta = build(secret).validate({ token: digits, timestamp: now, window: 1 });
  return delta === null ? null : Math.floor(now / 1000 / PERIOD) + delta;
}

// Checks a code of the account. Each time step is accepted once, even with parallel requests.
async function verifyCode(user, code) {
  if (!user.totp?.enabledAt) return false;
  const step = matchingStep(secrets.decrypt(user.totp.secret, user._id), code);
  if (step === null) return false;
  const { modifiedCount } = await User.updateOne(
    { _id: user._id, 'totp.secret': user.totp.secret, $or: [{ 'totp.lastStep': null }, { 'totp.lastStep': { $lt: step } }] },
    { $set: { 'totp.lastStep': step } },
  );
  return modifiedCount === 1;
}

const normalizeRecovery = (code) => (typeof code === 'string' ? code.toUpperCase().replace(/[^A-Z0-9]/g, '') : '');

function newRecoveryCodes() {
  const codes = Array.from({ length: RECOVERY_CODES }, () => {
    const chars = Array.from({ length: 10 }, () => RECOVERY_ALPHABET[crypto.randomInt(RECOVERY_ALPHABET.length)]).join('');
    return `${chars.slice(0, 5)}-${chars.slice(5)}`;
  });
  return { codes, digests: codes.map((code) => secrets.keyedDigest(normalizeRecovery(code))) };
}

// Single use: the code is removed by the same operation that checks it
async function consumeRecoveryCode(user, code) {
  const normalized = normalizeRecovery(code);
  if (normalized.length !== 10) return false;
  const digest = secrets.keyedDigest(normalized);
  const { modifiedCount } = await User.updateOne({ _id: user._id, recoveryCodes: digest }, { $pull: { recoveryCodes: digest } });
  return modifiedCount === 1;
}

module.exports = { newSecret, enrolmentData, matchingStep, verifyCode, newRecoveryCodes, consumeRecoveryCode };
