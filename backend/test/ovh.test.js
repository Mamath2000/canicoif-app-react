const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const ovh = require('../sms/providers/ovh');

const ENV = { OVH_APPLICATION_KEY: 'ak', OVH_APPLICATION_SECRET: 'as', OVH_CONSUMER_KEY: 'ck', SMS_SENDER: 'CANICOIF' };
const realFetch = global.fetch;
let calls;
let routes;

beforeEach(() => {
  Object.assign(process.env, ENV);
  ovh.resetCache();
  calls = [];
  routes = { '/auth/time': Math.floor(Date.now() / 1000), '/sms': ['sms-test-1'] };
  global.fetch = async (url, options = {}) => {
    const path = url.replace('https://eu.api.ovh.com/1.0', '');
    calls.push({ url, path, ...options });
    return path in routes ? new Response(JSON.stringify(routes[path])) : new Response('{"message":"not found"}', { status: 404 });
  };
});
afterEach(() => {
  global.fetch = realFetch;
  for (const name of Object.keys(ENV)) delete process.env[name];
});

test('send signs the request and returns the id of the message', async () => {
  routes['/sms/sms-test-1/jobs'] = { ids: [42], invalidReceivers: [] };
  assert.deepEqual(await ovh.send({ to: '+33600000000', text: 'Bonjour' }), { providerId: '42' });

  const { url, method, body, headers } = calls.at(-1);
  const sent = JSON.parse(body);
  assert.deepEqual([sent.receivers, sent.sender, sent.noStopClause], [['+33600000000'], 'CANICOIF', true]);
  const signed = ['as', 'ck', method, url, body, headers['X-Ovh-Timestamp']].join('+');
  assert.equal(headers['X-Ovh-Signature'], `$1$${crypto.createHash('sha1').update(signed).digest('hex')}`);
});

test('a refused number or request is an error', async () => {
  routes['/sms/sms-test-1/jobs'] = { ids: [], invalidReceivers: ['+33600000000'] };
  await assert.rejects(ovh.send({ to: '+33600000000', text: 'x' }), /refusé/);
  delete routes['/sms/sms-test-1/jobs'];
  await assert.rejects(ovh.send({ to: '+33600000000', text: 'x' }), /404/);
});

test('only final delivery receipts change the status', async () => {
  routes['/sms/sms-test-1/outgoing/1'] = { deliveryReceipt: 1 };
  routes['/sms/sms-test-1/outgoing/2'] = { deliveryReceipt: 2 };
  routes['/sms/sms-test-1/outgoing/3'] = { deliveryReceipt: 0 };
  const statuses = await ovh.fetchStatuses(['1', '2', '3', '4']);
  assert.deepEqual([...statuses.keys()], ['1', '2']);
  assert.equal(statuses.get('1').status, 'delivered');
  assert.equal(statuses.get('2').status, 'failed');
});

test('missing variables are reported by their name', () => {
  assert.equal(ovh.configError(), null);
  delete process.env.OVH_CONSUMER_KEY;
  assert.match(ovh.configError(), /OVH_CONSUMER_KEY/);
});
