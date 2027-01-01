import { z } from 'zod';
import { addDays, toLocalDate } from '../../shared/local-date.js';
import { localDateSchema, timezoneSchema } from '../../shared/schemas.js';
import { ACCENTS, AVATARS, CARDS, GENDERS, HEIGHT_CM, WEIGHT_UNITS } from './model.js';

// The first characters are how every JPEG begins.
const PHOTO = /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/;
const MAX_PHOTO_LENGTH = 80_000;

const EARLIEST_BIRTH = '1900-01-01';
// A day ahead of UTC is already today somewhere.
const isBirthDate = (date) =>
  date >= EARLIEST_BIRTH && date <= addDays(toLocalDate(new Date(), 'UTC'), 1);

export const updateProfileSchema = z
  .strictObject({
    displayName: z.string().trim().min(1).max(80).optional(),
    timezone: timezoneSchema.optional(),
    motto: z.string().trim().max(100).optional(),
    avatar: z.enum(AVATARS).optional(),
    accent: z.enum(ACCENTS).optional(),
    photo: z.string().max(MAX_PHOTO_LENGTH).regex(PHOTO, 'Must be a JPEG.').nullable().optional(),
    birthDate: localDateSchema
      .refine(isBirthDate, 'Must be a past date after 1900.')
      .nullable()
      .optional(),
    gender: z.enum(GENDERS).nullable().optional(),
    welcomed: z.literal(true).optional(),
    heightCm: z.number().min(HEIGHT_CM.min).max(HEIGHT_CM.max).nullable().optional(),
    place: z
      .strictObject({
        name: z.string().trim().min(1).max(100),
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        live: z.boolean().default(false),
      })
      .nullable()
      .optional(),
    weightUnit: z.enum(WEIGHT_UNITS).optional(),
    hiddenCards: z
      .array(z.enum(CARDS))
      .transform((cards) => [...new Set(cards)])
      .optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, 'Send at least one field to change.');
