import { Router } from 'express';
import { requireAuth } from '../auth/middleware.js';
import { listAchievements } from './service.js';

export function createAchievementRoutes() {
  const router = Router();
  router.get('/achievements', requireAuth, async (req, res) => {
    res.json({ data: await listAchievements(req.auth.userId) });
  });
  return router;
}
