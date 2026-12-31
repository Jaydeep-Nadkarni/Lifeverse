import { createSign, generateKeyPairSync } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { describe, expect, it } from 'vitest';
import { createGoogleVerifier } from '../src/modules/auth/google.js';

const CLIENT_ID = 'web.apps.googleusercontent.com';
const makeKeys = () =>
  generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
const google = makeKeys();

function signToken(claims = {}, privateKey = google.privateKey) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const content = [
    encode({ alg: 'RS256', kid: 'key-1', typ: 'JWT' }),
    encode({
      iss: 'https://accounts.google.com',
      aud: CLIENT_ID,
      sub: 'google-123',
      name: 'Asha Rao',
      iat: now,
      exp: now + 3600,
      ...claims,
    }),
  ].join('.');
  return `${content}.${createSign('RSA-SHA256').update(content).sign(privateKey, 'base64url')}`;
}

// The real Google library does the checking. Only its key download is replaced.
function buildVerifier(getCerts = async () => ({ certs: { 'key-1': google.publicKey } })) {
  const client = new OAuth2Client();
  client.getFederatedSignonCertsAsync = getCerts;
  return createGoogleVerifier(CLIENT_ID, client);
}

describe('createGoogleVerifier', () => {
  it('returns the identity from a valid token', async () => {
    await expect(buildVerifier()(signToken())).resolves.toEqual({
      googleSub: 'google-123',
      name: 'Asha Rao',
    });
  });

  const longAgo = Math.floor(Date.now() / 1000) - 7200;
  it.each([
    ['made for another app', () => signToken({ aud: 'other.apps.googleusercontent.com' })],
    ['from another issuer', () => signToken({ iss: 'https://evil.example.com' })],
    ['that has expired', () => signToken({ iat: longAgo - 3600, exp: longAgo })],
    ['signed by someone else', () => signToken({}, makeKeys().privateKey)],
    ['that is not a token', () => 'nonsense'],
  ])('rejects a token %s', async (_, makeToken) => {
    await expect(buildVerifier()(makeToken())).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHENTICATED',
    });
  });

  it('reports a Google outage as unavailable, not as a bad token', async () => {
    const verify = buildVerifier(async () => {
      throw new Error('network down');
    });
    await expect(verify(signToken())).rejects.toMatchObject({ status: 503 });
  });
});
