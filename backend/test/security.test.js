const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { startApp, PASSWORD } = require('./helpers');
const { hashPassword } = require('../utils/password');
const User = require('../models/User');
const RateLimit = require('../models/RateLimit');

const NEW_PASSWORD = 'nouveau-mot-de-passe';
let api, admin, tAdmin, counter = 0;

const createUser = async (fields = {}) => User.create({
  username: `compte${++counter}`, passwordHash: await hashPassword(PASSWORD), ...fields,
});
const flagReset = async (user) => (await api.call('POST', `/api/users/${user._id}/flag-reset`, { token: tAdmin })).data.tempPassword;
const resetPassword = (user, token, newPassword = NEW_PASSWORD) =>
  api.call('POST', `/api/users/${user._id}/reset-password`, { token, body: { tempPassword: 'SKIP', newPassword } });

before(async () => {
  api = await startApp('security');
  admin = await createUser({ username: 'admin', role: 'admin' });
  tAdmin = (await api.login('admin')).data.token;
});
after(() => api.stop());
beforeEach(() => RateLimit.deleteMany({}));

test('changement de mot de passe : réservé à une session ouverte avec le code temporaire', async () => {
  const user = await createUser();
  const session = (await api.login(user.username)).data.token;
  assert.equal((await resetPassword(user, session)).status, 401);
  await User.updateOne({ _id: user._id }, { resetFlag: true });
  assert.equal((await resetPassword(user, session)).status, 401);
  assert.equal((await User.findById(user._id)).passwordHash, user.passwordHash);
});

test('mot de passe trop court ou trop long : refusé à la création et à la réinitialisation', async () => {
  const create = (password) => api.call('POST', '/api/users', { token: tAdmin, body: { username: `n${++counter}`, password, role: 'user' } });
  for (const bad of ['onze-caract', 'é'.repeat(37), 123456789012]) assert.equal((await create(bad)).status, 400, String(bad));
  assert.equal((await create('douze-caract')).status, 201);

  const user = await createUser();
  const { token } = (await api.login(user.username, await flagReset(user))).data;
  assert.equal((await resetPassword(user, token, 'court')).status, 400);
  assert.equal((await resetPassword(user, token)).status, 200);
});

test('code temporaire : une seule utilisation', async () => {
  const user = await createUser();
  const code = await flagReset(user);
  const answers = await Promise.all([api.login(user.username, code), api.login(user.username, code)]);
  assert.deepEqual(answers.map((a) => a.status).sort(), [200, 401]);
  assert.equal((await api.login(user.username, code)).status, 401);
  // The old password does not come back
  assert.equal((await api.login(user.username)).status, 401);
});

test('code temporaire : expiration', async () => {
  const user = await createUser();
  const code = await flagReset(user);
  await User.updateOne({ _id: user._id }, { tempPasswordExpiresAt: new Date(Date.now() - 1000) });
  assert.equal((await api.login(user.username, code)).status, 401);
  // Code issued by an older version, without an end date
  await User.updateOne({ _id: user._id }, { $unset: { tempPasswordExpiresAt: 1 } });
  assert.equal((await api.login(user.username, code)).status, 401);
});

test('code temporaire : bloqué après 5 essais, même avec le bon code', async () => {
  const user = await createUser();
  const code = await flagReset(user);
  const wrong = code === '00000000' ? '11111111' : '00000000';
  await Promise.all(Array.from({ length: 5 }, () => api.login(user.username, wrong)));
  assert.equal((await api.login(user.username, code)).status, 401);
  // A new code works again
  assert.equal((await api.login(user.username, await flagReset(user))).status, 200);
});

test('jetons refusés dès la réinitialisation, le changement de mot de passe ou la suppression', async () => {
  const user = await createUser();
  const session = (await api.login(user.username)).data.token;
  assert.equal((await api.call('GET', '/api/clients', { token: session })).status, 200);
  const code = await flagReset(user);
  assert.equal((await api.call('GET', '/api/clients', { token: session })).status, 403);

  const reset = (await api.login(user.username, code)).data.token;
  assert.equal((await resetPassword(user, reset)).status, 200);
  assert.equal((await resetPassword(user, reset)).status, 403);

  const fresh = (await api.login(user.username, NEW_PASSWORD)).data.token;
  assert.equal((await api.call('GET', '/api/clients', { token: fresh })).status, 200);
  assert.equal((await api.call('DELETE', `/api/users/${user._id}`, { token: tAdmin })).status, 200);
  assert.equal((await api.call('GET', '/api/clients', { token: fresh })).status, 403);
});

test('rôle lu en base : un admin rétrogradé perd ses droits sans se reconnecter', async () => {
  const user = await createUser({ role: 'admin' });
  const { token } = (await api.login(user.username)).data;
  assert.equal((await api.call('GET', '/api/users', { token })).status, 200);
  await User.updateOne({ _id: user._id }, { role: 'user' });
  assert.equal((await api.call('GET', '/api/users', { token })).status, 403);
});

test('limite de tentatives : par compte et adresse, même réponse si le compte n\'existe pas', async () => {
  const user = await createUser();
  for (const name of [user.username, 'compte-inconnu']) {
    const statuses = [];
    for (let i = 0; i < 11; i++) statuses.push((await api.login(name, 'faux', '203.0.113.1')).status);
    assert.deepEqual(statuses, [...Array(10).fill(401), 429]);
  }
  const blocked = await api.login(user.username, PASSWORD, '203.0.113.1');
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  // Another address is not blocked by the first one
  assert.equal((await api.login(user.username, PASSWORD, '203.0.113.2')).status, 200);
});

test('limite de tentatives : par adresse, tous comptes confondus', async () => {
  const answers = await Promise.all(Array.from({ length: 55 }, (_, i) => api.login(`x${i}`, 'faux', '203.0.113.9')));
  assert.equal(answers.filter((a) => a.status === 401).length, 50);
  assert.equal(answers.filter((a) => a.status === 429).length, 5);
});

test('limite de tentatives : les connexions réussies ne comptent pas, la fenêtre expire', async () => {
  const user = await createUser();
  for (let i = 0; i < 12; i++) assert.equal((await api.login(user.username)).status, 200);
  for (let i = 0; i < 11; i++) await api.login(user.username, 'faux');
  assert.equal((await api.login(user.username)).status, 429);
  await RateLimit.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
  assert.equal((await api.login(user.username)).status, 200);
});

test('compte admin : ni suppression ni réinitialisation par l\'API', async () => {
  assert.equal((await api.call('POST', `/api/users/${admin._id}/flag-reset`, { token: tAdmin })).status, 400);
  assert.equal((await api.call('DELETE', `/api/users/${admin._id}`, { token: tAdmin })).status, 400);
});

test('utilisateurs : doublon sans tenir compte des majuscules, rôle inconnu, champs privés absents', async () => {
  const create = (body) => api.call('POST', '/api/users', { token: tAdmin, body: { password: PASSWORD, role: 'user', ...body } });
  assert.equal((await create({ username: 'ADMIN' })).status, 409);
  assert.equal((await create({ username: 'autre', role: 'root' })).status, 400);
  const { data } = await api.call('GET', '/api/users', { token: tAdmin });
  assert.deepEqual([...new Set(data.flatMap(Object.keys))].sort(), ['__v', '_id', 'resetFlag', 'role', 'username']);
});

test('requête mal formée : 400 en JSON, sans détail interne', async () => {
  const bad = await api.call('POST', '/api/users/pas-un-id/flag-reset', { token: tAdmin });
  assert.equal(bad.status, 400);
  assert.deepEqual(bad.data, { error: 'Identifiant invalide' });
  assert.equal((await api.call('POST', '/api/login')).status, 400);
});
