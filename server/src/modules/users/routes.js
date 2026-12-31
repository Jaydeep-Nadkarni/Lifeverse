import { Router } from 'express';
import { validate } from '../../http/validate.js';
import { requireAuth } from '../auth/middleware.js';
import { getProfile, updateProfile } from './service.js';
import { updateProfileSchema } from './validators.js';

export function createUserRoutes() {
  const router = Router();

  router.get('/me', requireAuth, async (req, res) => {
    res.json({ data: await getProfile(req.auth.userId) });
  });

  router.patch('/me', requireAuth, async (req, res) => {
    const changes = validate(updateProfileSchema, req.body);
    res.json({ data: await updateProfile(req.auth.userId, changes) });
  });

  return router;
}
