import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../http/validate.js';
import { localDateSchema } from '../../shared/schemas.js';
import { requireAuth } from '../auth/middleware.js';
import { MOST_AT_ONCE } from './rules.js';
import { buyReels, getReelsShop } from './service.js';

const shopSchema = z.strictObject({ date: localDateSchema });
const buySchema = z.strictObject({
  clientId: z.uuid(),
  localDate: localDateSchema,
  reels: z.number().int().min(1).max(MOST_AT_ONCE),
});

export function createReelsRoutes() {
  const router = Router();

  router.get('/reels', requireAuth, async (req, res) => {
    const { date } = validate(shopSchema, req.query);
    res.json({ data: await getReelsShop(req.auth.userId, date) });
  });

  router.post('/reels/purchases', requireAuth, async (req, res) => {
    const input = validate(buySchema, req.body);
    res.status(201).json({ data: await buyReels(req.auth.userId, input) });
  });

  return router;
}
