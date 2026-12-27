// Serves the built front end and the API on a throwaway database, refilled with fictitious data at each start.
const crypto = require('node:crypto');
const path = require('node:path');

const MONGO_URI = process.env.E2E_MONGO_URI || `mongodb://localhost:27017/canicoif-e2e-${process.env.E2E_PORT || 4173}-test`;
if (!/\/[^/?]+-test(\?|$)/.test(MONGO_URI)) throw new Error('E2E_MONGO_URI: the database name must end with "-test"');
process.env.TOTP_ENC_KEY = crypto.randomBytes(32).toString('hex');
process.env.APP_ORIGIN = `http://localhost:${process.env.E2E_PORT || 4173}`;
process.env.TRUST_PROXY = '';

const backend = path.join(__dirname, '../backend');
const mongoose = require(path.join(backend, 'node_modules/mongoose'));
const { seed } = require('./seed');

(async () => {
  await mongoose.connect(MONGO_URI);
  await mongoose.connection.dropDatabase();
  const app = require(path.join(backend, 'app.js'));
  await seed(backend);
  app.listen(process.env.E2E_PORT || 4173);
})();
