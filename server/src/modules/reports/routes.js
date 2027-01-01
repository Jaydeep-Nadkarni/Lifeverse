import { Router } from 'express';
import { z } from 'zod';
import { createRateLimit } from '../../http/rate-limit.js';
import { validate } from '../../http/validate.js';
import { requireAuth } from '../auth/middleware.js';
import { getReports, makeReport, prepareQuestions } from './service.js';

const answersSchema = z.strictObject({
  answers: z
    .record(z.string().max(20), z.string().max(40))
    .refine((answers) => Object.keys(answers).length <= 10, 'Too many answers.'),
});

export function createReportRoutes({ model }) {
  const router = Router();
  const limit = createRateLimit({ windowMs: 60 * 1000, limit: 10 });

  router.get('/reports', requireAuth, async (req, res) => {
    res.json({ data: await getReports(req.auth.userId) });
  });

  router.post('/reports/questions', limit, requireAuth, async (req, res) => {
    const questions = await prepareQuestions(req.auth.userId, {
      model,
      logger: req.log,
    });
    res.json({ data: { questions } });
  });

  router.post('/reports', limit, requireAuth, async (req, res) => {
    const { answers } = validate(answersSchema, req.body);
    const report = await makeReport(req.auth.userId, answers, {
      model,
      logger: req.log,
    });
    res.status(201).json({ data: report });
  });

  return router;
}
