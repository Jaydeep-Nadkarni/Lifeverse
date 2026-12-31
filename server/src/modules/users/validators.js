import { z } from 'zod';
import { timezoneSchema } from '../../shared/schemas.js';

export const updateProfileSchema = z
  .strictObject({
    displayName: z.string().trim().min(1).max(80).optional(),
    timezone: timezoneSchema.optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, 'Send at least one field to change.');
