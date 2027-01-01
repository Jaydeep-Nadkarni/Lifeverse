import { Router } from 'express';
import { validate } from '../../http/validate.js';
import { requireAuth } from '../auth/middleware.js';
import { createTask, deleteTask, listReminders, listTasks, updateTask } from './service.js';
import {
  createTaskSchema,
  listTasksSchema,
  remindersSchema,
  updateTaskSchema,
} from './validators.js';

export function createTaskRoutes() {
  const router = Router();

  router.get('/tasks', requireAuth, async (req, res) => {
    res.json({
      data: await listTasks(req.auth.userId, validate(listTasksSchema, req.query)),
    });
  });

  router.get('/tasks/reminders', requireAuth, async (req, res) => {
    const { days } = validate(remindersSchema, req.query);
    res.json({ data: await listReminders(req.auth.userId, days) });
  });

  router.post('/tasks', requireAuth, async (req, res) => {
    const input = validate(createTaskSchema, req.body);
    const { task, created } = await createTask(req.auth.userId, input);
    res.status(created ? 201 : 200).json({ data: task });
  });

  router.patch('/tasks/:taskId', requireAuth, async (req, res) => {
    const changes = validate(updateTaskSchema, req.body);
    res.json({
      data: await updateTask(req.auth.userId, req.params.taskId, changes),
    });
  });

  router.delete('/tasks/:taskId', requireAuth, async (req, res) => {
    await deleteTask(req.auth.userId, req.params.taskId);
    res.status(204).end();
  });

  return router;
}
