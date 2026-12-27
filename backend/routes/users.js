const express = require('express');
const crypto = require('crypto');
const User = require('../models/User');
const { isAdmin } = require('./login');
const { escapeRegex } = require('../utils/text');
const { passwordError, hashPassword } = require('../utils/password');
const router = express.Router();

const TEMP_CODE_TTL_MS = 24 * 60 * 60 * 1000;
const PRIVATE_FIELDS = '-passwordHash -tempPasswordHash -tempPasswordExpiresAt -tempPasswordAttempts -tokenVersion';

// Liste des utilisateurs
router.get('/', isAdmin, async (req, res) => {
  res.json(await User.find({}, PRIVATE_FIELDS));
});

// Créer un utilisateur
router.post('/', isAdmin, async (req, res) => {
  const { password, role } = req.body || {};
  const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  if (!username || !password || !role) return res.status(400).json({ error: 'Champs manquants' });
  if (!['admin', 'user'].includes(role)) return res.status(400).json({ error: 'Rôle inconnu' });

  // Vérification des doublons (la connexion ne distingue pas les majuscules)
  if (await User.exists({ username: { $regex: `^${escapeRegex(username)}$`, $options: 'i' } })) {
    return res.status(409).json({ error: 'Nom d\'utilisateur déjà pris' });
  }
  const invalid = passwordError(password);
  if (invalid) return res.status(400).json({ error: invalid });

  const user = await User.create({ username, passwordHash: await hashPassword(password), role });
  res.status(201).json({ id: user._id, username: user.username, role: user.role });
});

// Demande de réinitialisation : code temporaire affiché une seule fois, sessions en cours refusées
router.post('/:id/flag-reset', isAdmin, async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ error: 'Utilisateur non trouvé' });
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
    $inc: { tokenVersion: 1 },
  });
  res.json({ tempPassword }); // Affiché à l'admin uniquement
});

// Choix du nouveau mot de passe, après connexion avec le code temporaire
router.post('/:id/reset-password', async (req, res) => {
  if (!req.user.reset || req.user.id !== req.params.id) return res.status(401).json({ error: 'Non autorisé' });
  const { newPassword } = req.body || {};
  const invalid = passwordError(newPassword);
  if (invalid) return res.status(400).json({ error: invalid });

  const updated = await User.findOneAndUpdate({ _id: req.user.id, resetFlag: true }, {
    $set: { passwordHash: await hashPassword(newPassword), resetFlag: false, tempPasswordHash: null },
    $inc: { tokenVersion: 1 },
  });
  if (!updated) return res.status(400).json({ error: 'Non autorisé' });
  res.json({ message: 'Mot de passe réinitialisé' });
});

// Supprimer un utilisateur
router.delete('/:id', isAdmin, async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ error: 'Utilisateur non trouvé' });
  if (user.username === 'admin') {
    // 400 et non 403 : le front traite tout 403 comme une session invalide (déconnexion)
    return res.status(400).json({ error: 'Impossible de supprimer l\'utilisateur admin' });
  }
  await user.deleteOne();
  res.json({ message: 'Utilisateur supprimé avec succès' });
});

module.exports = router;
