import { Router } from 'express';
import { validate } from '../../http/validate.js';
import { requireAuth } from '../auth/middleware.js';
import { createHabit, listHabits, updateHabit } from './service.js';
import { createHabitSchema, listHabitsSchema, updateHabitSchema } from './validators.js';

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

  router.patch('/habits/:habitId', requireAuth, async (req, res) => {
    const changes = validate(updateHabitSchema, req.body);
    res.json({ data: await updateHabit(req.auth.userId, req.params.habitId, changes) });
  });

  return router;
}
