// OVHcloud SMS driver (https://eu.api.ovh.com/console/?section=%2Fsms). The token needs GET /sms, GET /sms/* and
// POST /sms/*/jobs.
const crypto = require('node:crypto');

const API = 'https://eu.api.ovh.com/1.0';
const TIMEOUT_MS = 15_000;
const VALIDITY_MINUTES = 12 * 60; // a reminder delivered later than this is useless
const REQUIRED = ['OVH_APPLICATION_KEY', 'OVH_APPLICATION_SECRET', 'OVH_CONSUMER_KEY', 'SMS_SENDER'];

let cache = {}; // clock difference with OVH and name of the SMS account, read once

async function http(url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(TIMEOUT_MS) });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw Object.assign(new Error(`OVH a refusé la demande (${response.status}) : ${data?.message || 'sans détail'}`), { status: response.status });
  return data;
}

async function call(method, path, body) {
  const { OVH_APPLICATION_KEY: key, OVH_APPLICATION_SECRET: secret, OVH_CONSUMER_KEY: consumer } = process.env;
  cache.delta ??= await http(`${API}/auth/time`) - Math.floor(Date.now() / 1000);
  const url = `${API}${path}`;
  const payload = body ? JSON.stringify(body) : '';
  const timestamp = Math.floor(Date.now() / 1000) + cache.delta;
  const signature = crypto.createHash('sha1').update([secret, consumer, method, url, payload, timestamp].join('+')).digest('hex');
  return http(url, {
    method,
    body: payload || undefined,
    headers: {
      'Content-Type': 'application/json', 'X-Ovh-Application': key, 'X-Ovh-Consumer': consumer,
      'X-Ovh-Timestamp': String(timestamp), 'X-Ovh-Signature': `$1$${signature}`,
    },
  });
}

// OVH_SMS_SERVICE is only needed when the OVH account has several SMS accounts
async function service() {
  if (process.env.OVH_SMS_SERVICE) return process.env.OVH_SMS_SERVICE;
  if (!cache.service) {
    const names = await call('GET', '/sms');
    if (names.length !== 1) throw new Error(names.length ? 'Plusieurs comptes SMS chez OVH : définir OVH_SMS_SERVICE' : 'Aucun compte SMS chez OVH');
    [cache.service] = names;
  }
  return cache.service;
}

module.exports = {
  name: 'ovh',
  simulated: false,
  configError() {
    const missing = REQUIRED.filter((name) => !process.env[name]);
    return missing.length ? `SMS_PROVIDER=ovh : variables manquantes : ${missing.join(', ')}` : null;
  },
  async send({ to, text }) {
    const report = await call('POST', `/sms/${await service()}/jobs`, {
      message: text,
      receivers: [to],
      sender: process.env.SMS_SENDER,
      senderForResponse: false,
      noStopClause: true, // an appointment reminder is not advertising
      charset: 'UTF-8',
      coding: '7bit',
      priority: 'high',
      validityPeriod: VALIDITY_MINUTES,
    });
    if (!report.ids?.length) throw new Error('Numéro refusé par OVH');
    return { providerId: String(report.ids[0]) };
  },
  async fetchStatuses(providerIds) {
    const account = await service();
    const statuses = new Map();
    for (const id of providerIds) {
      let message;
      try {
        message = await call('GET', `/sms/${account}/outgoing/${encodeURIComponent(id)}`);
      } catch (error) {
        if (error.status === 404) continue; // not sent yet, or removed from the history
        throw error;
      }
      // Delivery receipt: 1 delivered ; 2 and 16 not delivered ; any other value is not final
      if (message.deliveryReceipt === 1) statuses.set(id, { status: 'delivered' });
      else if ([2, 16].includes(message.deliveryReceipt)) statuses.set(id, { status: 'failed', error: 'SMS non remis au mobile' });
    }
    return statuses;
  },
  resetCache() { cache = {}; },
};
