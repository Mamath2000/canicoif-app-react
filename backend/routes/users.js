const express = require('express');
const crypto = require('crypto');
const User = require('../models/User');
const Passkey = require('../models/Passkey');
const GlobalSettings = require('../models/GlobalSettings');
const { isAdmin } = require('../middleware/auth');
const { audit } = require('../utils/audit');
const { escapeRegex } = require('../utils/text');
const { passwordError, hashPassword } = require('../utils/password');
const { revokeAccess } = require('../utils/sessions');
const { hasStatsAccess } = require('../utils/statsAccess');
const router = express.Router();

const TEMP_CODE_TTL_MS = 24 * 60 * 60 * 1000;
const NAME_MAX = 40;

// Displayed name without its outer spaces ('' for none), or null if it is not valid
function displayedName(value = '') {
  const name = typeof value === 'string' ? value.trim() : null;
  return name !== null && name.length <= NAME_MAX ? name : null;
}

router.use(isAdmin);

// Loads the account of the route
router.param('id', async (req, res, next, id) => {
  req.target = await User.findById(id);
  if (!req.target) return res.status(404).json({ error: 'Utilisateur non trouvé' });
  next();
});

// Liste des utilisateurs
router.get('/', async (req, res) => {
  const [settings, users, passkeys] = await Promise.all([
    GlobalSettings.read(),
    User.find().sort({ username: 1 }).lean(),
    Passkey.aggregate([{ $group: { _id: '$userId', count: { $sum: 1 } } }]),
  ]);
  const passkeyCount = new Map(passkeys.map((p) => [String(p._id), p.count]));
  res.json(users.map((u) => ({
    _id: u._id, username: u.username, name: u.name || '', role: u.role, resetFlag: Boolean(u.resetFlag),
    statsAccess: hasStatsAccess(u, settings), twoFactor: Boolean(u.totp?.enabledAt), passkeys: passkeyCount.get(String(u._id)) || 0,
  })));
});

// Créer un utilisateur
router.post('/', async (req, res) => {
  const { password, role } = req.body || {};
  const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  if (!username || !password || !role) return res.status(400).json({ error: 'Champs manquants' });
  if (!['admin', 'user'].includes(role)) return res.status(400).json({ error: 'Rôle inconnu' });
  const name = displayedName(req.body.name);
  if (name === null) return res.status(400).json({ error: 'Nom affiché invalide' });

  // Vérification des doublons (la connexion ne distingue pas les majuscules)
  if (await User.exists({ username: { $regex: `^${escapeRegex(username)}$`, $options: 'i' } })) {
    return res.status(409).json({ error: 'Nom d\'utilisateur déjà pris' });
  }
  const invalid = passwordError(password);
  if (invalid) return res.status(400).json({ error: invalid });

  const user = await User.create({ username, name: name || undefined, passwordHash: await hashPassword(password), role, statsAccess: false });
  await audit(req, 'user.create', { targetId: user._id, target: username });
  res.status(201).json({ id: user._id, username: user.username, role: user.role });
});

// Demande de réinitialisation : code temporaire affiché une seule fois, sessions en cours fermées
router.post('/:id/flag-reset', async (req, res) => {
  const user = req.target;
  if (user.username === 'admin') {
    return res.status(400).json({ error: 'Le mot de passe du compte admin se régénère côté serveur' });
  }
  const tempPassword = String(crypto.randomInt(100000000)).padStart(8, '0'); // 8 chiffres
  await User.updateOne({ _id: user._id }, {
    $set: {
      resetFlag: true,
      tempPasswordHash: await hashPassword(tempPassword),
      tempPasswordExpiresAt: new Date(Date.now() + TEMP_CODE_TTL_MS),
      tempPasswordAttempts: 0,
    },
  });
  await revokeAccess(user._id);
  await audit(req, 'user.reset-password', { targetId: user._id, target: user.username });
  res.json({ tempPassword }); // Affiché à l'admin uniquement
});

// Name shown in the application; empty: back to the username
router.post('/:id/name', async (req, res) => {
  const name = req.body?.name === undefined ? null : displayedName(req.body.name);
  if (name === null) return res.status(400).json({ error: 'Nom affiché invalide' });
  const user = req.target;
  await User.updateOne({ _id: user._id }, name ? { $set: { name } } : { $unset: { name: 1 } });
  await audit(req, 'user.name', { targetId: user._id, target: user.username });
  res.json({ success: true });
});

// Statistics shown or hidden for this account
router.post('/:id/stats-access', async (req, res) => {
  const { allowed } = req.body || {};
  if (typeof allowed !== 'boolean') return res.status(400).json({ error: 'Valeur invalide' });
  const user = req.target;
  await User.updateOne({ _id: user._id }, { $set: { statsAccess: allowed } });
  await audit(req, allowed ? 'user.stats-on' : 'user.stats-off', { targetId: user._id, target: user.username });
  res.json({ success: true });
});

// Lost phone: the account signs in again with its password only, and can enable 2FA again
router.post('/:id/reset-2fa', async (req, res) => {
  const user = req.target;
  await User.updateOne({ _id: user._id }, { $unset: { totp: 1, recoveryCodes: 1 } });
  await revokeAccess(user._id, { passkeys: true });
  await audit(req, 'user.reset-2fa', { targetId: user._id, target: user.username });
  res.json({ success: true });
});

// Supprimer un utilisateur
router.delete('/:id', async (req, res) => {
  const user = req.target;
  if (user.username === 'admin') {
    return res.status(400).json({ error: 'Impossible de supprimer l\'utilisateur admin' });
  }
  await user.deleteOne();
  await revokeAccess(user._id, { passkeys: true });
  await audit(req, 'user.delete', { targetId: user._id, target: user.username });
  res.json({ message: 'Utilisateur supprimé avec succès' });
});

module.exports = router;
