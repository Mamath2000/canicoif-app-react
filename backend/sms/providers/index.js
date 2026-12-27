// SMS providers. A driver is an object with:
//   name       stored with each message
//   simulated  true if nothing really leaves
//   send({ to, text, parts, reference }) -> { providerId }
//              to: E.164 number ; reference: stable identifier of the message, for the providers that refuse duplicates.
//              Must reject if the message is refused, with a message in French that can be shown to the user.
//   fetchStatuses(providerIds) -> Map of providerId -> { status: 'delivered' | 'failed', error }   (optional)
//              Only the messages whose fate is known.
// To add one: write its file, add it below, and set SMS_PROVIDER. Its credentials are read from the environment.
const DRIVERS = { log: require('./log') };

const providerName = () => process.env.SMS_PROVIDER || 'log';
const getProvider = () => DRIVERS[providerName()];

// Error text for the configuration of the server, or null
function providerError() {
  const provider = getProvider();
  if (!provider) return `SMS_PROVIDER inconnu : ${providerName()} (possibles : ${Object.keys(DRIVERS).join(', ')})`;
  // No real message from a test instance, whose data is often a copy of the real one
  if (process.env.TEST_BANNER === 'true' && !provider.simulated) return 'SMS_PROVIDER doit rester « log » sur une instance de test (TEST_BANNER=true)';
  return null;
}

module.exports = { DRIVERS, getProvider, providerError };
