import { Router } from 'express';
import { z } from 'zod';
import { PILLARS } from '../../constants.js';
import { validate } from '../../http/validate.js';
import { requireAuth } from '../auth/middleware.js';
import {
  finishFocus,
  getFocus,
  getFocusCity,
  getFocusHistory,
  getFocusStats,
  startFocus,
} from './service.js';

const startSchema = z.strictObject({
  pillar: z.enum(PILLARS).nullable().default(null),
  label: z.string().trim().min(1).max(40).nullable().default(null),
  plannedMinutes: z.number().int().min(5).max(120),
});

const historySchema = z.strictObject({
  days: z.coerce.number().int().min(1).max(366).default(7),
});

export function createFocusRoutes() {
  const router = Router();

  router.get('/focus', requireAuth, async (req, res) => {
    res.json({ data: await getFocus(req.auth.userId) });
  });

  router.get('/focus/history', requireAuth, async (req, res) => {
    const { days } = validate(historySchema, req.query);
    res.json({ data: await getFocusHistory(req.auth.userId, days) });
  });

  router.get('/focus/stats', requireAuth, async (req, res) => {
    res.json({ data: await getFocusStats(req.auth.userId) });
  });

  router.get('/focus/city', requireAuth, async (req, res) => {
    res.json({ data: await getFocusCity(req.auth.userId) });
  });

  router.post('/focus/sessions', requireAuth, async (req, res) => {
    const input = validate(startSchema, req.body);
    res.status(201).json({ data: await startFocus(req.auth.userId, input) });
  });

  router.post('/focus/sessions/:sessionId/finish', requireAuth, async (req, res) => {
    res.json({
      data: await finishFocus(req.auth.userId, req.params.sessionId),
    });
  });

  return router;
}
