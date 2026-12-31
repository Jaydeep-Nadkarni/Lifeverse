import { OAuth2Client } from 'google-auth-library';
import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';

// Returns a function that turns a Google ID token into the identity it proves.
export function createGoogleVerifier(clientId, client = new OAuth2Client()) {
  return async function verifyGoogleCredential(credential) {
    try {
      // Cached by the library. Fetched first so an outage is not reported as a bad token.
      await client.getFederatedSignonCertsAsync();
    } catch {
      throw new AppError(503, ERROR_CODES.SERVICE_UNAVAILABLE, 'Google sign-in is unavailable.');
    }

    try {
      // Checks the signature, audience, issuer and expiry.
      const ticket = await client.verifyIdToken({ idToken: credential, audience: clientId });
      const { sub, name } = ticket.getPayload();
      return { googleSub: sub, name };
    } catch {
      throw new AppError(401, ERROR_CODES.UNAUTHENTICATED, 'Google sign-in could not be verified.');
    }
  };
}
