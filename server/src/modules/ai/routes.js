import { Router } from 'express';
import { z } from 'zod';
import { createRateLimit } from '../../http/rate-limit.js';
import { validate } from '../../http/validate.js';
import { requireAuth } from '../auth/middleware.js';
import { approveProposal, listLog, rejectProposal, undoLogEntry } from './policy.js';
import { removeProof } from '../habits/service.js';
import { proofSchema } from '../habits/validators.js';
import { submitProof } from './proof.js';
import { clearMessages, getCoach, sendMessage, updateSettings } from './service.js';

const settingsSchema = z
  .strictObject({
    enabled: z.boolean(),
    autoGoals: z.boolean(),
    autoTasks: z.boolean(),
  })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'Send at least one field to change.');
const messageSchema = z.strictObject({
  text: z.string().trim().min(1).max(1000),
});
const logSchema = z.strictObject({
  cursor: z
    .string()
    .regex(/^[0-9a-f]{24}$/)
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// `model` is missing when the server has no provider key. Everything else still works then.
export function createCoachRoutes({ model }) {
  const router = Router();
  const available = Boolean(model);
  const coach = (req) => getCoach(req.auth.userId, { available });

  router.get('/coach', requireAuth, async (req, res) => {
    res.json({ data: await coach(req) });
  });

  router.patch('/coach/settings', requireAuth, async (req, res) => {
    const changes = validate(settingsSchema, req.body);
    res.json({ data: await updateSettings(req.auth.userId, changes) });
  });

  const limit = createRateLimit({ windowMs: 60 * 1000, limit: 10 });
  router.post('/coach/messages', limit, requireAuth, async (req, res) => {
    const { text } = validate(messageSchema, req.body);
    const data = await sendMessage(req.auth.userId, text, {
      model,
      logger: req.log,
    });
    res.status(201).json({ data });
  });

  router.post('/habits/:habitId/proofs', limit, requireAuth, async (req, res) => {
    const { url } = validate(proofSchema, req.body);
    const { habitId } = req.params;
    const data = await submitProof(req.auth.userId, habitId, url, {
      model,
      logger: req.log,
    });
    res.status(data.accepted ? 201 : 200).json({ data });
  });

  router.delete('/habits/:habitId/proofs/:proofId', requireAuth, async (req, res) => {
    await removeProof(req.auth.userId, req.params.habitId, req.params.proofId);
    res.status(204).end();
  });

  router.delete('/coach/messages', requireAuth, async (req, res) => {
    await clearMessages(req.auth.userId);
    res.status(204).end();
  });

  router.post('/coach/proposals/:proposalId/approve', requireAuth, async (req, res) => {
    await approveProposal(req.auth.userId, req.params.proposalId);
    res.json({ data: await coach(req) });
  });

  router.post('/coach/proposals/:proposalId/reject', requireAuth, async (req, res) => {
    await rejectProposal(req.auth.userId, req.params.proposalId);
    res.json({ data: await coach(req) });
  });

  router.get('/coach/log', requireAuth, async (req, res) => {
    res.json({
      data: await listLog(req.auth.userId, validate(logSchema, req.query)),
    });
  });

  router.post('/coach/log/:entryId/undo', requireAuth, async (req, res) => {
    await undoLogEntry(req.auth.userId, req.params.entryId);
    res.status(204).end();
  });

  return router;
}
