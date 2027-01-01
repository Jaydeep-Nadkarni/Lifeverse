import { Router } from 'express';
import { z } from 'zod';
import { PILLARS } from '../../constants.js';
import { validate } from '../../http/validate.js';
import { requireAuth } from '../auth/middleware.js';
import { DECORATIONS } from './rules.js';
import { buyDecoration, getCity } from './service.js';

const buySchema = z.strictObject({
  clientId: z.uuid(),
  district: z.enum(PILLARS),
  type: z.enum(DECORATIONS.map(({ type }) => type)),
});

export function createCityRoutes() {
  const router = Router();

  router.get('/city', requireAuth, async (req, res) => {
    res.json({ data: await getCity(req.auth.userId) });
  });

  router.post('/city/decorations', requireAuth, async (req, res) => {
    const input = validate(buySchema, req.body);
    res.status(201).json({ data: await buyDecoration(req.auth.userId, input) });
  });

  return router;
}
