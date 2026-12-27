// Application Express (routes, middlewares, front) sans démarrage : utilisée par server.js et par les tests
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const path = require('path');

const app = express();

// Adresse du client (limite de tentatives) : X-Forwarded-For n'est lu que s'il vient du reverse proxy.
// TRUST_PROXY : adresses séparées par des virgules, vide pour ne faire confiance à aucun proxy.
const trustedProxies = (process.env.TRUST_PROXY ?? '192.168.100.180').split(',').map((ip) => ip.trim()).filter(Boolean);
app.set('trust proxy', trustedProxies.length ? trustedProxies : false);

// En-têtes de sécurité (CSP, nosniff, frame-ancestors…). Pas de CORS : l'API ne sert que le front de même origine.
// - upgrade-insecure-requests désactivé : le développement et les tests se font en http
// - HSTS désactivé : le TLS est géré par le reverse proxy (NPM)
// - COOP et Origin-Agent-Cluster désactivés : ignorés en http par le navigateur (avertissements en console), sans apport ici
app.use(helmet({
  contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
  strictTransportSecurity: false,
  crossOriginOpenerPolicy: false,
  originAgentCluster: false,
}));
app.use(compression());
app.use(express.json());

const { csrfGuard, requireUser } = require('./middleware/auth');

// Données et sessions : jamais gardées en cache par le navigateur ou un proxy
app.use('/api', (req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); }, csrfGuard);

// Seules routes accessibles sans session complète : les étapes de connexion et l'enrôlement 2FA
app.use('/api/auth', require('./routes/auth'));
app.use('/api/account', require('./routes/account'));

app.use('/api', requireUser);
app.use('/api/banner', require('./routes/dev-banner'));
app.use('/api/clients', require('./routes/clients'));
app.use('/api/appointments', require('./routes/appointments'));
app.use('/api/animaux', require('./routes/animaux'));
app.use('/api/search', require('./routes/search'));
app.use('/api/reminders', require('./routes/reminders'));
app.use('/api/stats', require('./routes/stats'));
app.use('/api/settings', require('./routes/settings'));
// Admin seulement
app.use('/api/users', require('./routes/users'));
app.use('/api/audit', require('./routes/audit'));

// 📁 Fichiers statiques du frontend (build Vite)
const frontendPath = path.resolve(__dirname, '../frontend/dist');
// Fichiers de build versionnés (/assets, nom avec hash) : cache long ; les autres (index.html, sw.js…) sont revérifiés à chaque fois
app.use(express.static(frontendPath, {
  setHeaders(res, filePath) {
    if (filePath.includes(`${path.sep}assets${path.sep}`)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else {
      res.setHeader('Cache-Control', 'no-cache');
    }
  },
}));

// Fallback (après toutes les routes API) : 404 JSON pour l'API, sinon index.html (routage côté front)
app.use((req, res) => {
  if (req.originalUrl.startsWith('/api/')) {
    return res.status(404).json({ error: 'API introuvable' });
  }
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(frontendPath, 'index.html'));
});

// Erreurs non traitées par les routes : JSON court, détail dans les logs seulement
app.use((err, req, res, next) => {
  if (err.name === 'CastError') return res.status(400).json({ error: 'Identifiant invalide' });
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Erreur serveur' : 'Requête invalide' });
});

module.exports = app;
