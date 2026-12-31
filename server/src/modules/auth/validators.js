import { z } from 'zod';
import { timezoneSchema } from '../../shared/schemas.js';

export const googleSignInSchema = z.strictObject({
  credential: z.string().min(1).max(4096),
  // Only a starting value for new profiles, so an odd device setting must not block sign-in.
  timezone: timezoneSchema.optional().catch(undefined),
});
