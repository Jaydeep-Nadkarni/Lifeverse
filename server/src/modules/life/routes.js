import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../http/validate.js';
import { localDateSchema } from '../../shared/schemas.js';
import { requireAuth } from '../auth/middleware.js';
import { getDashboard } from './service.js';

const dashboardSchema = z.strictObject({ date: localDateSchema.optional() });

export function createLifeRoutes() {
  const router = Router();

  router.get('/dashboard', requireAuth, async (req, res) => {
    const { date } = validate(dashboardSchema, req.query);
    res.json({ data: await getDashboard(req.auth.userId, date) });
  });

  return router;
}
