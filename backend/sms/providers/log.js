// Default driver: nothing is sent. The log of the server shows that a message would have left, without the text
// nor the whole number, which are client data.
const crypto = require('node:crypto');

module.exports = {
  name: 'log',
  simulated: true,
  async send({ to, parts }) {
    console.log(`SMS simulé vers ${to.slice(0, 4)}…${to.slice(-2)} (${parts} SMS)`);
    return { providerId: `log-${crypto.randomUUID()}` };
  },
  async fetchStatuses(providerIds) {
    return new Map(providerIds.map((id) => [id, { status: 'delivered' }]));
  },
};
