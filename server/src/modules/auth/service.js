import { createHash, randomBytes } from 'node:crypto';
import { findOrCreateGoogleUser } from '../users/service.js';
import { Session } from './model.js';

const SESSION_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

export async function signInWithGoogle({ googleSub, name, timezone }) {
  const user = await findOrCreateGoogleUser({ googleSub, name, timezone });
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);
  await Session.create({ userId: user.id, tokenHash: hashToken(token), expiresAt });
  return { token, expiresAt: expiresAt.toISOString(), user };
}

// Returns null for an unknown or expired token.
export async function findSession(token) {
  // MongoDB removes expired sessions about once a minute, so the date is checked here too.
  const session = await Session.findOne({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() },
  }).lean();
  return session && { sessionId: session._id.toString(), userId: session.userId.toString() };
}

export async function endSession(userId, sessionId) {
  await Session.deleteOne({ _id: sessionId, userId });
}
