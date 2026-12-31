import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../http/validate.js';
import { requireAuth } from '../auth/middleware.js';
import { getRewards, listRewardHistory } from './service.js';

const historySchema = z.strictObject({
  cursor: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export function createRewardRoutes() {
  const router = Router();

  router.get('/rewards', requireAuth, async (req, res) => {
    res.json({ data: await getRewards(req.auth.userId) });
  });

  router.get('/rewards/history', requireAuth, async (req, res) => {
    const page = validate(historySchema, req.query);
    res.json({ data: await listRewardHistory(req.auth.userId, page) });
  });

  return router;
}
