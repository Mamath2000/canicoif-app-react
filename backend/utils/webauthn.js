// Passkeys (WebAuthn). They are bound to the host name of APP_ORIGIN, the public address of the application.
const {
  generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse,
} = require('@simplewebauthn/server');
const Passkey = require('../models/Passkey');
const WebauthnChallenge = require('../models/WebauthnChallenge');

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const origin = process.env.APP_ORIGIN ? new URL(process.env.APP_ORIGIN).origin : null;
const rpID = origin ? new URL(origin).hostname : null;
const isConfigured = () => origin !== null;

const saveChallenge = (challenge, purpose, userId) =>
  WebauthnChallenge.create({ _id: challenge, purpose, userId, expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS) });

// True once, for a challenge issued for this purpose (and this account)
const takeChallenge = (purpose, userId) => async (challenge) =>
  Boolean(await WebauthnChallenge.findOneAndDelete({ _id: challenge, purpose, expiresAt: { $gt: new Date() }, ...(userId ? { userId } : {}) }));

async function registrationOptions(user) {
  const existing = await Passkey.find({ userId: user._id }).lean();
  const options = await generateRegistrationOptions({
    rpName: 'Canicoif', rpID, userName: user.username, userDisplayName: user.username, userID: new Uint8Array(user._id.id),
    excludeCredentials: existing.map((p) => ({ id: p.credentialId, transports: p.transports })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
  });
  await saveChallenge(options.challenge, 'register', user._id);
  return options;
}

// Saves the new passkey, or returns null if the answer is not valid
async function register(user, response, name) {
  let result;
  try {
    result = await verifyRegistrationResponse({
      response, expectedChallenge: takeChallenge('register', user._id), expectedOrigin: origin, expectedRPID: rpID,
    });
  } catch {
    return null;
  }
  if (!result.verified) return null;
  const { id, publicKey, counter, transports } = result.registrationInfo.credential;
  return Passkey.create({
    credentialId: id, publicKey: Buffer.from(publicKey), counter, transports, userId: user._id, name, createdAt: new Date(),
  });
}

async function loginOptions() {
  const options = await generateAuthenticationOptions({ rpID, userVerification: 'required' });
  await saveChallenge(options.challenge, 'login');
  return options;
}

// Passkey behind a valid answer, or null
async function authenticate(response) {
  const passkey = typeof response?.id === 'string' ? await Passkey.findOne({ credentialId: response.id }) : null;
  if (!passkey) return null;
  try {
    const { verified, authenticationInfo } = await verifyAuthenticationResponse({
      response, expectedChallenge: takeChallenge('login'), expectedOrigin: origin, expectedRPID: rpID,
      credential: { id: passkey.credentialId, publicKey: new Uint8Array(passkey.publicKey), counter: passkey.counter, transports: passkey.transports },
    });
    if (!verified) return null;
    await Passkey.updateOne({ _id: passkey._id }, { counter: authenticationInfo.newCounter, lastUsedAt: new Date() });
    return passkey;
  } catch {
    return null;
  }
}

module.exports = { isConfigured, registrationOptions, register, loginOptions, authenticate };
