import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../http/validate.js';
import { localDateSchema } from '../../shared/schemas.js';
import { requireAuth } from '../auth/middleware.js';
import { clearEntry, listEntries, saveEntry } from './service.js';

const entrySchema = z.strictObject({
  mood: z.number().int().min(1).max(5),
  note: z.string().trim().max(1000).default(''),
});

const listSchema = z.strictObject({
  days: z.coerce.number().int().min(1).max(366).default(30),
});

export function createJournalRoutes() {
  const router = Router();

  router.get('/journal', requireAuth, async (req, res) => {
    const { days } = validate(listSchema, req.query);
    res.json({ data: await listEntries(req.auth.userId, days) });
  });

  router.put('/journal/:localDate', requireAuth, async (req, res) => {
    const localDate = validate(localDateSchema, req.params.localDate);
    const input = validate(entrySchema, req.body);
    res.json({ data: await saveEntry(req.auth.userId, localDate, input) });
  });

  router.delete('/journal/:localDate', requireAuth, async (req, res) => {
    const localDate = validate(localDateSchema, req.params.localDate);
    await clearEntry(req.auth.userId, localDate);
    res.status(204).end();
  });

  return router;
}
