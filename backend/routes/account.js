// Security of one's own account: two-factor authentication, passkeys, sessions and trusted devices
const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Session = require('../models/Session');
const TrustedDevice = require('../models/TrustedDevice');
const Passkey = require('../models/Passkey');
const GlobalSettings = require('../models/GlobalSettings');
const { requireSession, requireUser } = require('../middleware/auth');
const { audit } = require('../utils/audit');
const { verifyPassword } = require('../utils/password');
const rateLimit = require('../utils/rateLimit');
const secrets = require('../utils/secrets');
const sessions = require('../utils/sessions');
const totp = require('../utils/totp');
const webauthn = require('../utils/webauthn');
const router = express.Router();

const CONFIRMATION = { max: 10, windowMs: 15 * 60 * 1000 };

// The password is asked again before changing the protection of the account.
// 400 and not 401: the session is still valid.
async function confirmPassword(req, res, next) {
  const key = `confirm:${req.account._id}`;
  const limit = await rateLimit.hit(key, CONFIRMATION);
  if (!limit.allowed) return res.status(429).json({ error: 'Trop de tentatives. Réessayez plus tard.' });
  const { password } = req.body || {};
  if (typeof password !== 'string' || !(await verifyPassword(password, req.account.passwordHash))) {
    return res.status(400).json({ error: 'Mot de passe incorrect' });
  }
  await rateLimit.clear(key);
  next();
}

const view = ({ _id, name, device, createdAt, lastUsedAt, lastSeenAt, ip }) => ({ id: String(_id), name, device, createdAt, lastUsedAt, lastSeenAt, ip });

router.get('/', requireUser, async (req, res) => {
  const { _id, totp: twoFactor, recoveryCodes } = req.account;
  const [settings, passkeys, devices, open] = await Promise.all([
    GlobalSettings.read(),
    Passkey.find({ userId: _id }).sort({ createdAt: 1 }).lean(),
    sessions.validDevices(_id),
    Session.find({ userId: _id, stage: 'full', expiresAt: { $gt: new Date() } }).sort({ lastSeenAt: -1 }).lean(),
  ]);
  res.json({
    twoFactor: { available: secrets.isConfigured(), enabled: Boolean(twoFactor?.enabledAt), required: settings.require2fa, recoveryCodesLeft: recoveryCodes?.length || 0 },
    passkeysAvailable: webauthn.isConfigured(),
    passkeys: passkeys.map(view),
    devices: devices.map(view),
    sessions: open.map((s) => ({ ...view(s), current: String(s._id) === String(req.session._id) })),
  });
});

// --- TOTP. During a forced enrolment (stage "enroll"), the password has just been checked. ---

router.post('/totp/setup', requireSession('full', 'enroll'), (req, res, next) => (
  req.session.stage === 'enroll' ? next() : confirmPassword(req, res, next)
), async (req, res) => {
  if (!secrets.isConfigured()) return res.status(400).json({ error: 'Double authentification non configurée sur le serveur' });
  if (req.account.totp?.enabledAt) return res.status(400).json({ error: 'Double authentification déjà activée' });
  const secret = totp.newSecret();
  await User.updateOne({ _id: req.account._id, 'totp.enabledAt': null }, { $set: { totp: { pendingSecret: secrets.encrypt(secret, req.account._id) } } });
  res.json(await totp.enrolmentData(secret, req.account.username));
});

router.post('/totp/enable', requireSession('full', 'enroll'), async (req, res) => {
  const user = req.account;
  const pending = user.totp?.pendingSecret;
  if (!pending) return res.status(400).json({ error: 'Recommencez l\'activation' });
  const limit = await rateLimit.hit(`totp:${user._id}`, CONFIRMATION);
  if (!limit.allowed) return res.status(429).json({ error: 'Trop de tentatives. Réessayez plus tard.' });
  const step = totp.matchingStep(secrets.decrypt(pending, user._id), req.body?.code);
  if (step === null) return res.status(400).json({ error: 'Code incorrect' });

  const { codes, digests } = totp.newRecoveryCodes();
  const { modifiedCount } = await User.updateOne(
    { _id: user._id, 'totp.pendingSecret': pending },
    { $set: { totp: { secret: pending, enabledAt: new Date(), lastStep: step }, recoveryCodes: digests } },
  );
  if (!modifiedCount) return res.status(400).json({ error: 'Recommencez l\'activation' });
  await rateLimit.clear(`totp:${user._id}`);
  await sessions.revokeAccess(user._id, { except: req.session._id });
  if (req.session.stage === 'enroll') await sessions.openSession(req, res, user, 'full');
  await audit(req, 'account.2fa.enable');
  res.json({ recoveryCodes: codes });
});

router.post('/totp/disable', requireUser, confirmPassword, async (req, res) => {
  if ((await GlobalSettings.read()).require2fa) return res.status(400).json({ error: 'La double authentification est obligatoire' });
  await User.updateOne({ _id: req.account._id }, { $unset: { totp: 1, recoveryCodes: 1 } });
  await TrustedDevice.deleteMany({ userId: req.account._id });
  await audit(req, 'account.2fa.disable');
  res.json({ success: true });
});

router.post('/recovery-codes', requireUser, confirmPassword, async (req, res) => {
  if (!req.account.totp?.enabledAt) return res.status(400).json({ error: 'Double authentification non activée' });
  const { codes, digests } = totp.newRecoveryCodes();
  await User.updateOne({ _id: req.account._id }, { $set: { recoveryCodes: digests } });
  await audit(req, 'account.recovery');
  res.json({ recoveryCodes: codes });
});

// --- Passkeys ---

router.post('/passkeys/options', requireUser, confirmPassword, async (req, res) => {
  if (!webauthn.isConfigured()) return res.status(400).json({ error: 'Clés d\'accès non configurées sur le serveur' });
  res.json(await webauthn.registrationOptions(req.account));
});

// No password here: the challenge, bound to the account, was only issued after checking it
router.post('/passkeys', requireUser, async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 60) : '';
  const passkey = webauthn.isConfigured() ? await webauthn.register(req.account, req.body?.response, name || 'Clé d\'accès') : null;
  if (!passkey) return res.status(400).json({ error: 'La clé n\'a pas été enregistrée' });
  await audit(req, 'account.passkey.add', { targetId: passkey._id, target: passkey.name });
  res.status(201).json(view(passkey));
});

// --- Revocation ---

const revoke = (model, action) => async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Introuvable' });
  const removed = await model.findOneAndDelete({ _id: req.params.id, userId: req.account._id });
  if (!removed) return res.status(404).json({ error: 'Introuvable' });
  await audit(req, action, { targetId: removed._id, target: removed.name || removed.device });
  res.json({ success: true });
};
router.delete('/passkeys/:id', requireUser, revoke(Passkey, 'account.passkey.remove'));
router.delete('/devices/:id', requireUser, revoke(TrustedDevice, 'account.device.remove'));
router.delete('/sessions/:id', requireUser, revoke(Session, 'account.session.remove'));

module.exports = router;
