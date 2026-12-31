import { Router } from 'express';
import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { createRateLimit } from '../../http/rate-limit.js';
import { validate } from '../../http/validate.js';
import { requireAuth } from './middleware.js';
import { endSession, signInWithGoogle } from './service.js';
import { googleSignInSchema } from './validators.js';

export function createAuthRoutes({ verifyGoogleCredential }) {
  const router = Router();
  const signInLimit = createRateLimit({ windowMs: 15 * 60 * 1000, limit: 30 });

  router.post('/auth/google', signInLimit, async (req, res) => {
    const { credential, timezone } = validate(googleSignInSchema, req.body);
    if (!verifyGoogleCredential) {
      throw new AppError(503, ERROR_CODES.SERVICE_UNAVAILABLE, 'Google sign-in is not set up.');
    }
    const identity = await verifyGoogleCredential(credential);
    res.json({ data: await signInWithGoogle({ ...identity, timezone }) });
  });

  router.delete('/auth/session', requireAuth, async (req, res) => {
    await endSession(req.auth.userId, req.auth.sessionId);
    res.status(204).end();
  });

  return router;
}
