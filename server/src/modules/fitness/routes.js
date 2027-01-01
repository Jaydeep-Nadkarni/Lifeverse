import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../http/validate.js';
import { localDateSchema } from '../../shared/schemas.js';
import { requireAuth } from '../auth/middleware.js';
import { listGymDays } from '../habits/service.js';
import { planHomeWorkout } from './plan.js';
import { MAX_EXERCISES } from './rules.js';
import { removeHomeWorkout, saveHomeWorkout } from './service.js';

const doneSchema = z.strictObject({
  done: z.array(z.number().int().min(0).max(10_000)).min(1).max(MAX_EXERCISES),
});
const historySchema = z.strictObject({
  skip: z.coerce.number().int().min(0).max(100_000).default(0),
});

export function createFitnessRoutes({ model }) {
  const router = Router();

  router.post('/workouts/home', requireAuth, async (req, res) => {
    const workout = await planHomeWorkout(req.auth.userId, { model, logger: req.log });
    res.status(201).json({ data: workout });
  });

  router.put('/workouts/home/:localDate', requireAuth, async (req, res) => {
    const localDate = validate(localDateSchema, req.params.localDate);
    const { done } = validate(doneSchema, req.body);
    res.json({ data: await saveHomeWorkout(req.auth.userId, localDate, done) });
  });

  router.delete('/workouts/home/:localDate', requireAuth, async (req, res) => {
    const localDate = validate(localDateSchema, req.params.localDate);
    await removeHomeWorkout(req.auth.userId, localDate);
    res.status(204).end();
  });

  // Only the days at the gym. A workout at home is not part of it.
  router.get('/workouts/gym', requireAuth, async (req, res) => {
    const { skip } = validate(historySchema, req.query);
    res.json({ data: await listGymDays(req.auth.userId, skip) });
  });

  return router;
}
