import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../http/validate.js';
import { requireAuth } from '../auth/middleware.js';
import { deleteAccount, exportAccount } from './service.js';

const deleteSchema = z.strictObject({ confirm: z.literal('DELETE') });

export function createAccountRoutes() {
  const router = Router();

  router.get('/me/export', requireAuth, async (req, res) => {
    res.json({ data: await exportAccount(req.auth.userId) });
  });

  router.delete('/me', requireAuth, async (req, res) => {
    validate(deleteSchema, req.body);
    await deleteAccount(req.auth.userId);
    res.status(204).end();
  });

  return router;
}
