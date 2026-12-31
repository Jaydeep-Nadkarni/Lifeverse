import { Router } from 'express';
import { z } from 'zod';
import { PILLARS } from '../../constants.js';
import { validate } from '../../http/validate.js';
import { requireAuth } from '../auth/middleware.js';
import { finishFocus, getFocus, startFocus } from './service.js';

const startSchema = z.strictObject({
  pillar: z.enum(PILLARS),
  plannedMinutes: z.number().int().min(5).max(120),
});

export function createFocusRoutes() {
  const router = Router();

  router.get('/focus', requireAuth, async (req, res) => {
    res.json({ data: await getFocus(req.auth.userId) });
  });

  router.post('/focus/sessions', requireAuth, async (req, res) => {
    const input = validate(startSchema, req.body);
    res.status(201).json({ data: await startFocus(req.auth.userId, input) });
  });

  router.post('/focus/sessions/:sessionId/finish', requireAuth, async (req, res) => {
    res.json({ data: await finishFocus(req.auth.userId, req.params.sessionId) });
  });

  return router;
}
