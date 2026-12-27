// Minimal software authenticator (ES256), to test the passkey routes without a browser
const crypto = require('node:crypto');
const { isoCBOR } = require('@simplewebauthn/server/helpers');

const b64 = (data) => Buffer.from(data).toString('base64url');
const sha256 = (data) => crypto.createHash('sha256').update(data).digest();

function createAuthenticator(origin) {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const credentialId = crypto.randomBytes(32);
  const jwk = publicKey.export({ format: 'jwk' });
  let counter = 0;

  const clientData = (type, challenge, from) => Buffer.from(JSON.stringify({ type, challenge, origin: from, crossOrigin: false }));
  // Flags: user present 0x01, user verified 0x04, attested credential 0x40
  function authData(rpID, flags, extra = Buffer.alloc(0)) {
    const count = Buffer.alloc(4);
    count.writeUInt32BE(++counter);
    return Buffer.concat([sha256(rpID), Buffer.from([flags]), count, extra]);
  }

  return {
    create(options, { from = origin } = {}) {
      const cose = new Map([[1, 2], [3, -7], [-1, 1], [-2, new Uint8Array(Buffer.from(jwk.x, 'base64url'))], [-3, new Uint8Array(Buffer.from(jwk.y, 'base64url'))]]);
      const length = Buffer.alloc(2);
      length.writeUInt16BE(credentialId.length);
      const attested = Buffer.concat([Buffer.alloc(16), length, credentialId, isoCBOR.encode(cose)]);
      const attestation = new Map([['fmt', 'none'], ['attStmt', new Map()], ['authData', new Uint8Array(authData(options.rp.id, 0x45, attested))]]);
      return {
        id: b64(credentialId), rawId: b64(credentialId), type: 'public-key', clientExtensionResults: {},
        response: { clientDataJSON: b64(clientData('webauthn.create', options.challenge, from)), attestationObject: b64(isoCBOR.encode(attestation)), transports: ['internal'] },
      };
    },
    get(options, { from = origin, flags = 0x05 } = {}) {
      const data = authData(options.rpId, flags);
      const client = clientData('webauthn.get', options.challenge, from);
      return {
        id: b64(credentialId), rawId: b64(credentialId), type: 'public-key', clientExtensionResults: {},
        response: { clientDataJSON: b64(client), authenticatorData: b64(data), signature: b64(crypto.sign('sha256', Buffer.concat([data, sha256(client)]), privateKey)) },
      };
    },
  };
}

module.exports = { createAuthenticator };
