import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../http/validate.js';
import { localDateSchema } from '../../shared/schemas.js';
import { requireAuth } from '../auth/middleware.js';
import { getDashboard, getProgress } from './service.js';

const dashboardSchema = z.strictObject({ date: localDateSchema.optional() });
const progressSchema = z.strictObject({
  days: z.enum(['7', '30']).default('7').transform(Number),
});

export function createLifeRoutes() {
  const router = Router();

  router.get('/dashboard', requireAuth, async (req, res) => {
    const { date } = validate(dashboardSchema, req.query);
    res.json({ data: await getDashboard(req.auth.userId, date) });
  });

  router.get('/progress', requireAuth, async (req, res) => {
    const { days } = validate(progressSchema, req.query);
    res.json({ data: await getProgress(req.auth.userId, days) });
  });

  return router;
}
