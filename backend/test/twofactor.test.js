const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { TOTP, Secret } = require('otpauth');
const { startApp, PASSWORD } = require('./helpers');
const { createAuthenticator } = require('./passkeyClient');
const { hashPassword } = require('../utils/password');
const { checkConfiguration } = require('../utils/startup');
const secrets = require('../utils/secrets');
const User = require('../models/User');
const Session = require('../models/Session');
const TrustedDevice = require('../models/TrustedDevice');
const RateLimit = require('../models/RateLimit');
const GlobalSettings = require('../models/GlobalSettings');
const AuditLog = require('../models/AuditLog');

let api, sAdmin, counter = 0;
const post = (path, as, body = {}, extra = {}) => api.call('POST', path, { as, body, ...extra });
const get = (path, as) => api.call('GET', path, { as });
const codeAt = (secret, steps = 0) => new TOTP({ secret: Secret.fromBase32(secret) }).generate({ timestamp: Date.now() + steps * 30000 });

// Second step, then the answer to "trust this device?"
async function secondFactor(as, body, trust = false) {
  const accepted = await post('/api/auth/totp', as, body);
  return accepted.status === 200 ? post('/api/auth/trust', accepted.session, { trust }) : accepted;
}

const createUser = async (fields = {}) => User.create({ username: `compte${++counter}`, passwordHash: await hashPassword(PASSWORD), ...fields });

// Account with 2FA enabled through the API; the last accepted time step is cleared so that tests do not wait
async function enrolledUser() {
  const user = await createUser();
  const { session } = await api.login(user.username);
  const { data: { secret } } = await post('/api/account/totp/setup', session, { password: PASSWORD });
  const { data: { recoveryCodes } } = await post('/api/account/totp/enable', session, { code: codeAt(secret) });
  await User.updateOne({ _id: user._id }, { $unset: { 'totp.lastStep': 1 } });
  return { user, session, secret, recoveryCodes };
}

before(async () => {
  api = await startApp('twofactor');
  await createUser({ username: 'admin', role: 'admin' });
  sAdmin = (await api.login('admin')).session;
});
after(() => api.stop());
beforeEach(async () => { await RateLimit.deleteMany({}); await GlobalSettings.deleteMany({}); });

test('cookies : HttpOnly, Secure, SameSite=Strict, jeton absent de la base', async () => {
  const user = await createUser();
  const res = await api.login(user.username);
  const [cookie] = res.headers.getSetCookie();
  assert.match(cookie, /^__Host-canicoif=[\w-]{43}; Path=\/; Expires=.*; HttpOnly; Secure; SameSite=Strict$/);
  const token = cookie.split(/[=;]/)[1];
  assert.equal(await Session.countDocuments({ tokenHash: token }), 0);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.ok(!JSON.stringify(res.data).includes(token));
});

test('CSRF : une écriture sans l\'en-tête de l\'application, ou venant d\'un autre site, est refusée', async () => {
  const body = { nom: 'Pirate' };
  assert.equal((await post('/api/clients', sAdmin, body, { headers: { 'X-Requested-With': '' } })).status, 403);
  assert.equal((await post('/api/clients', sAdmin, body, { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
  assert.equal((await post('/api/auth/logout', sAdmin, {}, { headers: { 'X-Requested-With': '' } })).status, 403);
  assert.equal((await post('/api/clients', sAdmin, body, { headers: { 'Sec-Fetch-Site': 'same-origin' } })).status, 201);
});

test('session : déconnexion et expiration', async () => {
  const user = await createUser();
  const { session } = await api.login(user.username);
  await post('/api/auth/logout', session);
  assert.equal((await get('/api/clients', session)).status, 401);
  const other = (await api.login(user.username)).session;
  await Session.updateMany({ userId: user._id }, { expiresAt: new Date(Date.now() - 1) });
  assert.equal((await get('/api/clients', other)).status, 401);
  assert.equal((await get('/api/auth/me', other)).data.step, 'login');
});

test('2FA facultative : le mot de passe seul suffit tant qu\'elle n\'est pas activée', async () => {
  const user = await createUser();
  const { data } = await api.login(user.username);
  assert.equal(data.step, 'full');
  assert.equal(data.user.twoFactor, false);
});

test('activation : mot de passe redemandé, code vérifié, secret chiffré, autres sessions fermées', async () => {
  const user = await createUser();
  const other = (await api.login(user.username)).session;
  const { session } = await api.login(user.username);
  assert.equal((await post('/api/account/totp/setup', session, { password: 'faux' })).status, 400);
  const setup = await post('/api/account/totp/setup', session, { password: PASSWORD });
  assert.match(setup.data.qrCode, /^data:image\/png;base64,/);
  assert.equal((await api.login(user.username)).data.step, 'full'); // not active before the first code
  assert.equal((await post('/api/account/totp/enable', session, { code: '12' })).status, 400);
  const enabled = await post('/api/account/totp/enable', session, { code: codeAt(setup.data.secret) });
  assert.equal(enabled.data.recoveryCodes.length, 10);

  const raw = JSON.stringify(await User.findById(user._id).lean());
  assert.ok(!raw.includes(setup.data.secret));
  for (const code of enabled.data.recoveryCodes) assert.ok(!raw.includes(code) && !raw.includes(code.replace('-', '')));
  assert.equal((await get('/api/clients', other)).status, 401);
  assert.equal((await get('/api/clients', session)).status, 200);
});

test('connexion en deux étapes : rien d\'accessible avant le code, un code ne sert qu\'une fois', async () => {
  const { user, secret } = await enrolledUser();
  const first = await api.login(user.username);
  assert.deepEqual(first.data, { step: 'totp' });
  for (const path of ['/api/clients', '/api/account', '/api/settings']) assert.equal((await get(path, first.session)).status, 401, path);
  assert.equal((await post('/api/account/totp/disable', first.session, { password: PASSWORD })).status, 401);

  const code = codeAt(secret);
  const done = await post('/api/auth/totp', first.session, { code: `${code.slice(0, 3)} ${code.slice(3)}` });
  assert.deepEqual(done.data, { step: 'trust' });
  assert.equal((await get('/api/clients', done.session)).status, 401); // not signed in before the answer
  assert.equal((await get('/api/auth/me', done.session)).data.step, 'trust');
  assert.equal((await post('/api/auth/trust', first.session, { trust: true })).status, 401);
  assert.equal((await post('/api/auth/trust', done.session, { trust: 'oui' })).status, 400);
  const signedIn = await post('/api/auth/trust', done.session, { trust: false });
  assert.equal(signedIn.data.step, 'full');
  assert.equal((await get('/api/clients', signedIn.session)).status, 200);
  assert.equal((await get('/api/clients', first.session)).status, 401); // the token changes at each step
  assert.equal((await post('/api/auth/trust', done.session, { trust: true })).status, 401); // answered once
  assert.equal(await TrustedDevice.countDocuments({ userId: user._id }), 0);

  const again = await api.login(user.username);
  assert.equal((await post('/api/auth/totp', again.session, { code })).status, 400);
});

test('code TOTP : décalage d\'une période accepté, pas de deux ; un seul gagnant en parallèle', async () => {
  const { user, secret } = await enrolledUser();
  const a = (await api.login(user.username)).session;
  const b = (await api.login(user.username)).session;
  assert.equal((await post('/api/auth/totp', a, { code: codeAt(secret, -3) })).status, 400);
  const code = codeAt(secret, 1);
  const results = await Promise.all([post('/api/auth/totp', a, { code }), post('/api/auth/totp', b, { code })]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 400]);
});

test('code TOTP : essais limités', async () => {
  const { user, secret } = await enrolledUser();
  const { session } = await api.login(user.username);
  const statuses = [];
  for (let i = 0; i < 11; i++) statuses.push((await post('/api/auth/totp', session, { code: 'abcdef' })).status);
  assert.deepEqual(statuses, [...Array(10).fill(400), 429]);
  assert.equal((await post('/api/auth/totp', session, { code: codeAt(secret) })).status, 429);
});

test('codes de secours : usage unique, renouvelables', async () => {
  const { user, session, recoveryCodes } = await enrolledUser();
  const use = async (recoveryCode) => post('/api/auth/totp', (await api.login(user.username)).session, { recoveryCode });
  assert.equal((await use(recoveryCodes[0].toLowerCase().replace('-', ' '))).status, 200);
  assert.equal((await use(recoveryCodes[0])).status, 400);
  assert.equal((await get('/api/account', session)).data.twoFactor.recoveryCodesLeft, 9);
  const { data } = await post('/api/account/recovery-codes', session, { password: PASSWORD });
  assert.equal((await use(recoveryCodes[1])).status, 400);
  assert.equal((await use(data.recoveryCodes[1])).status, 200);
});

test('appareil de confiance : dispense du code, pas du mot de passe, durée réglable et révocable', async () => {
  const { user, session, secret } = await enrolledUser();
  const pending = await api.login(user.username);
  const trusted = await secondFactor(pending.session, { code: codeAt(secret) }, true);
  const device = trusted.session;
  const loginFromDevice = async () => (await api.login(user.username, PASSWORD, { as: device })).data.step;

  assert.equal(await loginFromDevice(), 'full');
  assert.equal((await api.login(user.username, 'faux', { as: device })).status, 401);
  assert.equal((await api.login(user.username)).data.step, 'totp');

  // The cookie of one account does not exempt another
  const other = await enrolledUser();
  assert.equal((await api.login(other.user.username, PASSWORD, { as: device })).data.step, 'totp');

  // 30 days by default, up to 90; a shorter duration applies to the devices already trusted
  const saved = await TrustedDevice.findOne({ userId: user._id });
  assert.equal(Math.round((saved.expiresAt - saved.createdAt) / 86400e3), 30);
  for (const bad of [0, 91, 1.5, '30']) assert.equal((await post('/api/settings', sAdmin, { trustedDeviceDays: bad })).status, 400);
  assert.equal((await post('/api/settings', sAdmin, { trustedDeviceDays: 90 })).status, 200);
  await TrustedDevice.collection.updateOne({ _id: saved._id }, { $set: { createdAt: new Date(Date.now() - 10 * 86400e3) } });
  await post('/api/settings', sAdmin, { trustedDeviceDays: 7 });
  assert.equal(await loginFromDevice(), 'totp');
  await post('/api/settings', sAdmin, { trustedDeviceDays: 30 });
  assert.equal(await loginFromDevice(), 'full');

  const { data } = await get('/api/account', session);
  assert.equal(data.devices.length, 1);
  assert.equal((await api.call('DELETE', `/api/account/devices/${data.devices[0].id}`, { as: other.session })).status, 404);
  assert.equal((await api.call('DELETE', `/api/account/devices/${data.devices[0].id}`, { as: session })).status, 200);
  assert.equal(await loginFromDevice(), 'totp');
});

test('sessions : liste et révocation', async () => {
  const user = await createUser();
  const a = (await api.login(user.username)).session;
  const b = (await api.login(user.username)).session;
  const { data } = await get('/api/account', a);
  assert.equal(data.sessions.length, 2);
  const target = data.sessions.find((s) => !s.current);
  assert.equal((await api.call('DELETE', `/api/account/sessions/${target.id}`, { as: a })).status, 200);
  assert.equal((await get('/api/clients', b)).status, 401);
  assert.equal((await get('/api/clients', a)).status, 200);
});

test('désactivation : mot de passe redemandé, refusée si la 2FA est obligatoire', async () => {
  const { user, session } = await enrolledUser();
  assert.equal((await post('/api/account/totp/disable', session)).status, 400);
  await GlobalSettings.updateOne({}, { require2fa: true }, { upsert: true });
  assert.equal((await post('/api/account/totp/disable', session, { password: PASSWORD })).status, 400);
  await GlobalSettings.deleteMany({});
  assert.equal((await post('/api/account/totp/disable', session, { password: PASSWORD })).status, 200);
  assert.equal((await api.login(user.username)).data.step, 'full');
});

test('2FA obligatoire : refusée s\'il manque un compte, enrôlement imposé ensuite aux nouveaux', async () => {
  const kept = await User.find().lean();
  await User.deleteMany({ username: { $ne: 'admin' } });
  const refused = await post('/api/settings', sAdmin, { require2fa: true });
  assert.equal(refused.status, 400);
  assert.match(refused.data.error, /admin/);

  const setup = await post('/api/account/totp/setup', sAdmin, { password: PASSWORD });
  await post('/api/account/totp/enable', sAdmin, { code: codeAt(setup.data.secret) });
  assert.equal((await post('/api/settings', sAdmin, { require2fa: true })).status, 200);

  const user = await createUser();
  const enroll = await api.login(user.username);
  assert.equal(enroll.data.step, 'enroll');
  assert.equal((await get('/api/clients', enroll.session)).status, 401);
  const { data: { secret } } = await post('/api/account/totp/setup', enroll.session);
  const done = await post('/api/account/totp/enable', enroll.session, { code: codeAt(secret) });
  assert.equal(done.data.recoveryCodes.length, 10);
  assert.equal((await get('/api/clients', done.session)).status, 200);

  await User.deleteMany({});
  await User.insertMany(kept);
});

test('réinitialisation du mot de passe : le second facteur reste demandé', async () => {
  const { user, secret } = await enrolledUser();
  const { data: { tempPassword } } = await post(`/api/users/${user._id}/flag-reset`, sAdmin);
  const reset = await api.login(user.username, tempPassword);
  assert.equal(reset.data.step, 'reset');
  await post('/api/auth/password', reset.session, { newPassword: 'nouveau-mot-de-passe' });
  const next = await api.login(user.username, 'nouveau-mot-de-passe');
  assert.equal(next.data.step, 'totp');
  assert.equal((await post('/api/auth/totp', next.session, { code: codeAt(secret) })).status, 200);
});

test('réinitialisation de la 2FA : admin seulement, ferme sessions, appareils et clés', async () => {
  const { user, session, secret } = await enrolledUser();
  const pending = await api.login(user.username);
  const device = (await secondFactor(pending.session, { code: codeAt(secret) }, true)).session;
  assert.equal((await post(`/api/users/${user._id}/reset-2fa`, session)).status, 403);
  assert.equal((await post(`/api/users/${user._id}/reset-2fa`, sAdmin)).status, 200);
  assert.equal((await get('/api/clients', device)).status, 401);
  assert.equal(await TrustedDevice.countDocuments({ userId: user._id }), 0);
  assert.equal((await api.login(user.username)).data.step, 'full');
});

test('clé d\'accès : enregistrement puis connexion sans mot de passe ni code', async () => {
  const { user, session } = await enrolledUser();
  const key = createAuthenticator('http://localhost:5173');
  assert.equal((await post('/api/account/passkeys/options', session)).status, 400); // password required
  const { data: creation } = await post('/api/account/passkeys/options', session, { password: PASSWORD });
  const response = key.create(creation);
  const added = await post('/api/account/passkeys', session, { response, name: 'Téléphone' });
  assert.equal(added.status, 201);
  assert.equal((await post('/api/account/passkeys', session, { response })).status, 400); // challenge already used

  const options = async () => (await post('/api/auth/passkey/options')).data;
  const assertion = key.get(await options());
  const done = await post('/api/auth/passkey', undefined, { response: assertion });
  assert.equal(done.data.user.username, user.username);
  assert.equal((await get('/api/clients', done.session)).status, 200);

  // Replay, wrong site, user not verified, challenge issued for something else
  assert.equal((await post('/api/auth/passkey', undefined, { response: assertion })).status, 401);
  assert.equal((await post('/api/auth/passkey', undefined, { response: key.get(await options(), { from: 'https://exemple.test' }) })).status, 401);
  assert.equal((await post('/api/auth/passkey', undefined, { response: key.get(await options(), { flags: 0x01 }) })).status, 401);
  const { data: { challenge } } = await post('/api/account/passkeys/options', session, { password: PASSWORD });
  assert.equal((await post('/api/auth/passkey', undefined, { response: key.get({ challenge, rpId: 'localhost' }) })).status, 401);
  assert.equal((await post('/api/auth/passkey', undefined, { response: { id: { $ne: null } } })).status, 401);

  // Closed by a password reset, then by its removal
  await post(`/api/users/${user._id}/flag-reset`, sAdmin);
  assert.equal((await post('/api/auth/passkey', undefined, { response: key.get(await options()) })).status, 401);
  await User.updateOne({ _id: user._id }, { resetFlag: false });
  const fresh = await post('/api/auth/passkey', undefined, { response: key.get(await options()) });
  assert.equal(fresh.status, 200);
  assert.equal((await api.call('DELETE', `/api/account/passkeys/${added.data.id}`, { as: fresh.session })).status, 200);
  assert.equal((await post('/api/auth/passkey', undefined, { response: key.get(await options()) })).status, 401);
});

test('clé d\'accès : un défi ne sert qu\'au compte qui l\'a demandé', async () => {
  const [a, b] = [await createUser(), await createUser()];
  const [sa, sb] = [(await api.login(a.username)).session, (await api.login(b.username)).session];
  const { data: creation } = await post('/api/account/passkeys/options', sa, { password: PASSWORD });
  const response = createAuthenticator('http://localhost:5173').create(creation);
  assert.equal((await post('/api/account/passkeys', sb, { response })).status, 400);
});

test('secrets : liés au compte et à la clé, altération détectée', () => {
  const sealed = secrets.encrypt('secret', 'compte-a');
  assert.equal(secrets.decrypt(sealed, 'compte-a'), 'secret');
  assert.throws(() => secrets.decrypt(sealed, 'compte-b'));
  assert.throws(() => secrets.decrypt(sealed.slice(0, -2) + 'AA', 'compte-a'));
});

test('démarrage : refusé si la clé manque ou ne correspond pas alors que la 2FA est utilisée', async () => {
  const key = process.env.TOTP_ENC_KEY;
  await enrolledUser();
  try {
    await checkConfiguration();
    process.env.TOTP_ENC_KEY = crypto.randomBytes(32).toString('hex');
    await assert.rejects(checkConfiguration(), /ne correspond pas/);
    process.env.TOTP_ENC_KEY = 'trop-courte';
    await assert.rejects(checkConfiguration(), /invalide/);
    delete process.env.TOTP_ENC_KEY;
    await assert.rejects(checkConfiguration(), /manquante/);
    const enrolled = await User.find({ 'totp.enabledAt': { $ne: null } }).lean();
    await User.updateMany({}, { $unset: { totp: 1 } });
    await checkConfiguration(); // nobody uses 2FA: starts, and the activation is refused
    const { session } = await api.login((await createUser()).username);
    assert.equal((await get('/api/account', session)).data.twoFactor.available, false);
    assert.equal((await post('/api/account/totp/setup', session, { password: PASSWORD })).status, 400);
    for (const { _id, totp } of enrolled) await User.updateOne({ _id }, { $set: { totp } });
  } finally {
    process.env.TOTP_ENC_KEY = key;
  }
});

test('journal : connexions, échecs, actions, champs modifiés sans leurs valeurs ; admin seulement', async () => {
  await AuditLog.deleteMany({});
  const user = await createUser();
  await api.login(user.username, 'faux');
  await api.login('mot-de-passe-tape-au-mauvais-endroit', 'faux');
  const { session } = await api.login(user.username);
  const { data: client } = await post('/api/clients', session, { nom: 'Dupont', prenom: 'Serge', adresse: { ville: 'Vouillé' } });
  await api.call('PUT', `/api/clients/${client._id}`, { as: session, body: { nom: 'Dupont', mobile: '06 39 98 01 24', adresse: { ville: 'Poitiers' } } });
  await api.call('PUT', `/api/clients/${client._id}`, { as: session, body: { nom: 'Dupont' } }); // nothing changed
  await api.call('DELETE', `/api/clients/${client._id}`, { as: session });

  assert.equal((await get('/api/audit', session)).status, 403);
  const { data } = await get('/api/audit', sAdmin);
  assert.deepEqual(data.entries.map((e) => e.action), ['client.delete', 'client.update', 'client.create', 'login.password', 'login.failure', 'login.failure']);
  assert.deepEqual(data.entries[1].fields.sort(), ['adresse', 'mobile']);
  assert.equal(data.entries[1].target, 'Serge Dupont');
  assert.equal(data.entries[4].username, 'compte inconnu');
  assert.ok(!JSON.stringify(data).match(/0639980124|mauvais-endroit/));
  assert.equal((await get('/api/audit?type=login', sAdmin)).data.total, 3);
});
