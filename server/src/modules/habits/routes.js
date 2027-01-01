import { Router } from 'express';
import { validate } from '../../http/validate.js';
import { requireAuth } from '../auth/middleware.js';
import { localDateSchema } from '../../shared/schemas.js';
import {
  addStarterGoals,
  clearRecord,
  createHabit,
  listHabits,
  saveRecord,
  updateHabit,
} from './service.js';
import {
  createHabitSchema,
  listHabitsSchema,
  saveRecordSchema,
  updateHabitSchema,
} from './validators.js';

export function createHabitRoutes() {
  const router = Router();

  router.get('/habits', requireAuth, async (req, res) => {
    const { includeArchived } = validate(listHabitsSchema, req.query);
    const habits = await listHabits(req.auth.userId, {
      includeArchived: includeArchived === 'true',
    });
    res.json({ data: habits });
  });

  router.post('/habits', requireAuth, async (req, res) => {
    const input = validate(createHabitSchema, req.body);
    res.status(201).json({ data: await createHabit(req.auth.userId, input) });
  });

  router.post('/habits/starter', requireAuth, async (req, res) => {
    res.json({ data: await addStarterGoals(req.auth.userId) });
  });

  router.patch('/habits/:habitId', requireAuth, async (req, res) => {
    const changes = validate(updateHabitSchema, req.body);
    res.json({
      data: await updateHabit(req.auth.userId, req.params.habitId, changes),
    });
  });

  router.put('/habits/:habitId/records/:localDate', requireAuth, async (req, res) => {
    const localDate = validate(localDateSchema, req.params.localDate);
    const input = validate(saveRecordSchema, req.body);
    res.json({
      data: await saveRecord(req.auth.userId, req.params.habitId, localDate, input),
    });
  });

  router.delete('/habits/:habitId/records/:localDate', requireAuth, async (req, res) => {
    const localDate = validate(localDateSchema, req.params.localDate);
    await clearRecord(req.auth.userId, req.params.habitId, localDate);
    res.status(204).end();
  });

  return router;
}
