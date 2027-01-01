import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../http/validate.js';
import { requireAuth } from '../auth/middleware.js';
import { CODE_LENGTH, getInvite, redeemInvite } from './service.js';

// Also accepts how people write it: abcd-efgh.
const redeemSchema = z.strictObject({
  code: z
    .string()
    .max(40)
    .transform((text) => text.toUpperCase().replace(/[^A-Z0-9]/g, ''))
    .refine((code) => code.length === CODE_LENGTH, `A code has ${CODE_LENGTH} signs.`),
});

// `link` is the address of the website, for the message to a friend.
export function createInviteRoutes({ link }) {
  const router = Router();

  router.get('/invites', requireAuth, async (req, res) => {
    res.json({ data: { ...(await getInvite(req.auth.userId)), link } });
  });

  router.post('/invites/redeem', requireAuth, async (req, res) => {
    const { code } = validate(redeemSchema, req.body);
    res.json({ data: { ...(await redeemInvite(req.auth.userId, code)), link } });
  });

  return router;
}
