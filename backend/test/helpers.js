// Shared by the test files: each one has its own database, so that they can run in parallel.
// TEST_MONGO_URI (default mongodb://localhost:27017/canicoif-test): the name must end with "-test".
const crypto = require('node:crypto');

const BASE_URI = process.env.TEST_MONGO_URI || 'mongodb://localhost:27017/canicoif-test';
if (!/\/[^/?]+-test(\?|$)/.test(BASE_URI)) {
  throw new Error(`TEST_MONGO_URI doit viser une base dont le nom finit par "-test" (reçu : ${BASE_URI})`);
}
// Read when the app is loaded: must be set before
process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
process.env.TRUST_PROXY = '127.0.0.1,::1';

const mongoose = require('mongoose');

const PASSWORD = 'mot-de-passe-de-test';

// Starts the app on an empty database; returns { call, login, stop }
async function startApp(name) {
  await mongoose.connect(BASE_URI.replace(/-test(\?|$)/, `-${name}-test$1`));
  await mongoose.connection.dropDatabase();
  const app = require('../app');
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  const server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  const base = `http://localhost:${server.address().port}`;

  async function call(method, path, { token, body, ip } = {}) {
    const res = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(ip ? { 'X-Forwarded-For': ip } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    let data = null;
    try { data = await res.json(); } catch { /* empty or not JSON */ }
    return { status: res.status, data, headers: res.headers };
  }
  const login = (username, password = PASSWORD, ip) => call('POST', '/api/login', { body: { username, password }, ip });
  async function stop() {
    await new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); });
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
  return { call, login, stop };
}

module.exports = { startApp, PASSWORD };
