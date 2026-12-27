const express = require('express');
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const { escapeRegex } = require('../utils/text');
const { verifyPassword } = require('../utils/password');
const rateLimit = require('../utils/rateLimit');
const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET; // required, checked at startup in server.js
const JWT_EXPIRES_IN = '12h';
const RESET_JWT_EXPIRES_IN = '15m';
const TEMP_CODE_MAX_ATTEMPTS = 5;

const WINDOW_MS = 15 * 60 * 1000;
const ACCOUNT_FROM_IP = { max: 10, windowMs: WINDOW_MS };
const PER_IP = { max: 50, windowMs: WINDOW_MS };      // the whole shop shares one address
const PER_ACCOUNT = { max: 50, windowMs: WINDOW_MS }; // high enough that one address cannot lock an account

const BAD_CREDENTIALS = 'Identifiants invalides';

function signToken(user, extra = {}, expiresIn = JWT_EXPIRES_IN) {
  const payload = { username: user.username, id: user._id, role: user.role, v: user.tokenVersion || 0, ...extra };
  return jwt.sign(payload, JWT_SECRET, { expiresIn });
}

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

// POST /api/login
router.post('/', async (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
    return res.status(400).json({ error: 'Champs manquants' });
  }

  const account = username.toLowerCase();
  const keys = { both: `login:${req.ip}:${account}`, ip: `login-ip:${req.ip}`, account: `login-account:${account}` };
  const limit = await rateLimit.hitAll([
    { key: keys.both, ...ACCOUNT_FROM_IP }, { key: keys.ip, ...PER_IP }, { key: keys.account, ...PER_ACCOUNT },
  ]);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfter));
    return res.status(429).json({ error: `Trop de tentatives. Réessayez dans ${Math.ceil(limit.retryAfter / 60)} min.` });
  }

  // Case-insensitive exact match
  const user = await User.findOne({ username: { $regex: `^${escapeRegex(username)}$`, $options: 'i' } });

  let authenticated;
  if (user?.resetFlag) authenticated = await consumeTempCode(user, password);
  else authenticated = (await verifyPassword(password, user?.passwordHash)) ? user : null;
  if (!authenticated) return res.status(401).json({ error: BAD_CREDENTIALS });

  await Promise.all([rateLimit.clear(keys.both), rateLimit.release(keys.ip), rateLimit.release(keys.account)]);

  const { username: name, role, _id: id } = authenticated;
  if (authenticated.resetFlag) {
    // This token only allows choosing a new password
    const token = signToken(authenticated, { reset: true }, RESET_JWT_EXPIRES_IN);
    return res.json({ success: true, token, username: name, role, reset: true, id });
  }
  res.json({ success: true, token: signToken(authenticated), username: name, role, id });
});

// Middleware pour vérifier le token JWT.
// Un token de réinitialisation (reset: true, obtenu avec le code temporaire) n'est accepté
// que si allowReset est vrai : il ne sert qu'à changer le mot de passe.
function verifyJWT({ allowReset }) {
  return async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Token manquant' });
    }
    let payload;
    try {
      payload = jwt.verify(authHeader.split(' ')[1], JWT_SECRET);
    } catch {
      return res.status(403).json({ error: 'Token invalide' });
    }
    if (payload.reset && !allowReset) {
      return res.status(403).json({ error: 'Mot de passe à réinitialiser' });
    }
    // The account is read on each request: a deleted or reset account loses access at once
    const user = await User.findById(payload.id).select('username role tokenVersion').lean();
    if (!user || (user.tokenVersion || 0) !== (payload.v || 0)) {
      return res.status(403).json({ error: 'Token invalide' });
    }
    req.user = { id: String(user._id), username: user.username, role: user.role, reset: payload.reset === true };
    next();
  };
}
const authenticateJWT = verifyJWT({ allowReset: false });
const authenticateResetJWT = verifyJWT({ allowReset: true });

// Middleware admin (à placer après authenticateJWT / authenticateResetJWT)
function isAdmin(req, res, next) {
  if (req.user && req.user.role === 'admin' && !req.user.reset) return next();
  return res.status(403).json({ error: 'Accès refusé' });
}

// Exporte les middlewares pour les utiliser ailleurs
router.authenticateJWT = authenticateJWT;
router.authenticateResetJWT = authenticateResetJWT;
router.isAdmin = isAdmin;

module.exports = router;
