import { z } from 'zod';
import { timezoneSchema } from '../../shared/schemas.js';
import { ACCENTS, AVATARS, CARDS, WEIGHT_UNITS } from './model.js';

export const updateProfileSchema = z
  .strictObject({
    displayName: z.string().trim().min(1).max(80).optional(),
    timezone: timezoneSchema.optional(),
    motto: z.string().trim().max(100).optional(),
    avatar: z.enum(AVATARS).optional(),
    accent: z.enum(ACCENTS).optional(),
    weightUnit: z.enum(WEIGHT_UNITS).optional(),
    hiddenCards: z
      .array(z.enum(CARDS))
      .transform((cards) => [...new Set(cards)])
      .optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, 'Send at least one field to change.');
