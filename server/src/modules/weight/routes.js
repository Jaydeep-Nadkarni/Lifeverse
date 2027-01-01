import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../http/validate.js';
import { localDateSchema } from '../../shared/schemas.js';
import { requireAuth } from '../auth/middleware.js';
import { getWeight, removeWeight, saveWeight } from './service.js';

const listSchema = z.strictObject({
  days: z.coerce.number().int().min(7).max(366).default(30),
});
const saveSchema = z.strictObject({
  kg: z
    .number()
    .min(20)
    .max(400)
    .transform((kg) => Math.round(kg * 100) / 100),
});

export function createWeightRoutes() {
  const router = Router();

  router.get('/weight', requireAuth, async (req, res) => {
    const { days } = validate(listSchema, req.query);
    res.json({ data: await getWeight(req.auth.userId, days) });
  });

  router.put('/weight/:localDate', requireAuth, async (req, res) => {
    const localDate = validate(localDateSchema, req.params.localDate);
    const { kg } = validate(saveSchema, req.body);
    res.json({ data: await saveWeight(req.auth.userId, localDate, kg) });
  });

  router.delete('/weight/:localDate', requireAuth, async (req, res) => {
    const localDate = validate(localDateSchema, req.params.localDate);
    await removeWeight(req.auth.userId, localDate);
    res.status(204).end();
  });

  return router;
}
