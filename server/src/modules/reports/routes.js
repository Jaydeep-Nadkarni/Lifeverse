import { Router } from 'express';
import { z } from 'zod';
import { createRateLimit } from '../../http/rate-limit.js';
import { validate } from '../../http/validate.js';
import { requireAuth } from '../auth/middleware.js';
import { getReports, makeReport } from './service.js';

const answersSchema = z.strictObject({
  answers: z.partialRecord(
    z.enum(['energy', 'proud', 'hardest', 'best', 'next']),
    z.string().trim().max(500),
  ),
});

export function createReportRoutes({ model }) {
  const router = Router();
  const limit = createRateLimit({ windowMs: 60 * 1000, limit: 10 });

  router.get('/reports', requireAuth, async (req, res) => {
    res.json({ data: await getReports(req.auth.userId) });
  });

  router.post('/reports', limit, requireAuth, async (req, res) => {
    const { answers } = validate(answersSchema, req.body);
    const report = await makeReport(req.auth.userId, answers, { model, logger: req.log });
    res.status(201).json({ data: report });
  });

  return router;
}
