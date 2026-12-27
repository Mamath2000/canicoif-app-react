const User = require('../models/User');
const { findSession } = require('../utils/sessions');

// Requests that change something must come from our own pages: a form or a page of another site cannot
// add this header, and the cookies are SameSite=Strict
function csrfGuard(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const site = req.get('sec-fetch-site');
  if (req.get('x-requested-with') !== 'canicoif' || (site && site !== 'same-origin')) {
    return res.status(403).json({ error: 'Requête refusée' });
  }
  next();
}

// Attaches the session and the account, read on each request: a revoked session loses access at once.
// 401 is only for a missing session: the front end then goes back to the sign-in page.
const requireSession = (...stages) => async (req, res, next) => {
  const session = await findSession(req);
  const user = session && stages.includes(session.stage) ? await User.findById(session.userId) : null;
  if (!user) return res.status(401).json({ error: 'Connexion requise' });
  req.session = session;
  req.account = user;
  req.user = { id: String(user._id), username: user.username, role: user.role };
  next();
};

const requireUser = requireSession('full');

function isAdmin(req, res, next) {
  if (req.user?.role === 'admin') return next();
  return res.status(403).json({ error: 'Accès refusé' });
}

module.exports = { csrfGuard, requireSession, requireUser, isAdmin };
