// Sign-in, step by step: password, then second factor, forced password change or enrolment if needed
const express = require('express');
const User = require('../models/User');
const GlobalSettings = require('../models/GlobalSettings');
const { requireSession } = require('../middleware/auth');
const { audit } = require('../utils/audit');
const { escapeRegex } = require('../utils/text');
const { passwordError, verifyPassword, hashPassword } = require('../utils/password');
const rateLimit = require('../utils/rateLimit');
const sessions = require('../utils/sessions');
const totp = require('../utils/totp');
const webauthn = require('../utils/webauthn');
const router = express.Router();

const TEMP_CODE_MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const ACCOUNT_FROM_IP = { max: 10, windowMs: WINDOW_MS };
const PER_IP = { max: 50, windowMs: WINDOW_MS };      // the whole shop shares one address
const PER_ACCOUNT = { max: 50, windowMs: WINDOW_MS }; // high enough that one address cannot lock an account
const SECOND_FACTOR = { max: 10, windowMs: WINDOW_MS };

const BAD_CREDENTIALS = 'Identifiants invalides';

function tooMany(res, { retryAfter }) {
  res.setHeader('Retry-After', String(retryAfter));
  return res.status(429).json({ error: `Trop de tentatives. Réessayez dans ${Math.ceil(retryAfter / 60)} min.` });
}

// What the front end needs to know about the signed-in account
const describe = (user) => ({ id: String(user._id), username: user.username, name: user.name || '', role: user.role, twoFactor: Boolean(user.totp?.enabledAt) });

// Temporary code given by the admin: valid once, for a limited time and number of attempts
async function consumeTempCode(user, code) {
  // The attempt is counted before the check, so that parallel requests cannot exceed the limit
  const counted = await User.findOneAndUpdate(
    {
      _id: user._id, resetFlag: true, tempPasswordHash: { $ne: null }, tempPasswordExpiresAt: { $gt: new Date() },
      $or: [{ tempPasswordAttempts: null }, { tempPasswordAttempts: { $lt: TEMP_CODE_MAX_ATTEMPTS } }],
    },
    { $inc: { tempPasswordAttempts: 1 } },
    { returnDocument: 'after' },
  );
  const match = await verifyPassword(code, counted?.tempPasswordHash);
  if (!match) return null;
  // Only one request can clear the code
  return User.findOneAndUpdate(
    { _id: user._id, tempPasswordHash: counted.tempPasswordHash },
    { $set: { tempPasswordHash: null }, $unset: { tempPasswordExpiresAt: 1, tempPasswordAttempts: 1 } },
    { returnDocument: 'after' },
  );
}

// Session in progress, and what the sign-in page can offer. Always 200: being signed out is not an error.
router.get('/me', async (req, res) => {
  const session = await sessions.findSession(req);
  const user = session && await User.findById(session.userId);
  res.json({
    step: user ? session.stage : 'login',
    user: user && session.stage === 'full' ? describe(user) : null,
    passkeys: webauthn.isConfigured(),
    trustedDeviceDays: (await GlobalSettings.read()).trustedDeviceDays,
  });
});

router.post('/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
    return res.status(400).json({ error: 'Champs manquants' });
  }

  const account = username.toLowerCase();
  const keys = { both: `login:${req.ip}:${account}`, ip: `login-ip:${req.ip}`, account: `login-account:${account}` };
  const limit = await rateLimit.hitAll([
    { key: keys.both, ...ACCOUNT_FROM_IP }, { key: keys.ip, ...PER_IP }, { key: keys.account, ...PER_ACCOUNT },
  ]);

  // Case-insensitive exact match
  const found = await User.findOne({ username: { $regex: `^${escapeRegex(username)}$`, $options: 'i' } });
  // An unknown name is not recorded as typed: it is sometimes a password entered in the wrong field
  const who = found ? { user: found } : { user: { username: 'compte inconnu' } };
  if (!limit.allowed) {
    await audit(req, 'login.blocked', who);
    return tooMany(res, limit);
  }

  let user;
  if (found?.resetFlag) user = await consumeTempCode(found, password);
  else user = (await verifyPassword(password, found?.passwordHash)) ? found : null;
  if (!user) {
    await audit(req, 'login.failure', who);
    return res.status(401).json({ error: BAD_CREDENTIALS });
  }
  await Promise.all([rateLimit.clear(keys.both), rateLimit.release(keys.ip), rateLimit.release(keys.account)]);

  if (user.resetFlag) return nextStep(req, res, user, 'reset');
  if (user.totp?.enabledAt && !(await sessions.isTrustedDevice(req, user))) return nextStep(req, res, user, 'totp');
  if (!user.totp?.enabledAt && (await GlobalSettings.read()).require2fa) return nextStep(req, res, user, 'enroll');
  return complete(req, res, user, 'login.password');
});

async function nextStep(req, res, user, stage) {
  await sessions.openSession(req, res, user, stage);
  res.json({ step: stage });
}

async function complete(req, res, user, action) {
  await sessions.openSession(req, res, user, 'full');
  await audit(req, action, { user });
  res.json({ step: 'full', user: describe(user) });
}

// Second step: code of the authenticator application, or recovery code
router.post('/totp', requireSession('totp'), async (req, res) => {
  const user = req.account;
  const { code, recoveryCode } = req.body || {};
  const key = `totp:${user._id}`;
  const limit = await rateLimit.hit(key, SECOND_FACTOR);
  if (!limit.allowed) {
    await audit(req, 'login.blocked');
    return tooMany(res, limit);
  }
  const valid = recoveryCode ? await totp.consumeRecoveryCode(user, recoveryCode) : await totp.verifyCode(user, code);
  if (!valid) {
    await audit(req, 'login.failure');
    return res.status(400).json({ error: 'Code incorrect ou déjà utilisé' });
  }
  await rateLimit.clear(key);
  await audit(req, recoveryCode ? 'login.recovery' : 'login.totp', { user });
  return nextStep(req, res, user, 'trust');
});

// Last step: the device is only remembered on an explicit answer. Both answers sign in.
router.post('/trust', requireSession('trust'), async (req, res) => {
  const { trust } = req.body || {};
  if (typeof trust !== 'boolean') return res.status(400).json({ error: 'Champs manquants' });
  if (trust) await sessions.trustDevice(req, res, req.account);
  await sessions.openSession(req, res, req.account, 'full');
  res.json({ step: 'full', user: describe(req.account) });
});

// Passkey: possession of the device and fingerprint or PIN, so both factors at once
router.post('/passkey/options', async (req, res) => {
  if (!webauthn.isConfigured()) return res.status(404).json({ error: 'Clés d\'accès non configurées' });
  const limit = await rateLimit.hit(`passkey-ip:${req.ip}`, PER_IP);
  if (!limit.allowed) return tooMany(res, limit);
  res.json(await webauthn.loginOptions());
});

router.post('/passkey', async (req, res) => {
  if (!webauthn.isConfigured()) return res.status(404).json({ error: 'Clés d\'accès non configurées' });
  const key = `login-ip:${req.ip}`;
  const limit = await rateLimit.hit(key, PER_IP);
  if (!limit.allowed) return tooMany(res, limit);
  const passkey = await webauthn.authenticate(req.body?.response);
  const user = passkey && await User.findById(passkey.userId);
  // A pending password reset closes every way in
  if (!user || user.resetFlag) {
    await audit(req, 'login.failure', { user: user || { username: 'compte inconnu' } });
    return res.status(401).json({ error: 'Clé non reconnue' });
  }
  await rateLimit.release(key);
  if (!user.totp?.enabledAt && (await GlobalSettings.read()).require2fa) return nextStep(req, res, user, 'enroll');
  return complete(req, res, user, 'login.passkey');
});

// New password, after signing in with the temporary code. The account then signs in normally, second factor included.
router.post('/password', requireSession('reset'), async (req, res) => {
  const { newPassword } = req.body || {};
  const invalid = passwordError(newPassword);
  if (invalid) return res.status(400).json({ error: invalid });
  const passwordHash = await hashPassword(newPassword);
  const updated = await User.findOneAndUpdate({ _id: req.account._id, resetFlag: true }, { $set: { passwordHash, resetFlag: false, tempPasswordHash: null } });
  if (!updated) return res.status(400).json({ error: 'Demande déjà traitée' });
  await sessions.closeSession(req, res);
  await sessions.revokeAccess(updated._id);
  await audit(req, 'account.password');
  res.json({ step: 'login' });
});

router.post('/logout', async (req, res) => {
  await sessions.closeSession(req, res);
  res.json({ step: 'login' });
});

module.exports = router;
