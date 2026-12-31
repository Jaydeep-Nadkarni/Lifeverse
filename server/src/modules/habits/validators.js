import { z } from 'zod';
import { PILLARS } from '../../constants.js';

const fields = {
  pillar: z.enum(PILLARS),
  title: z.string().trim().min(1).max(120),
  schedule: z.strictObject({
    daysOfWeek: z
      .array(z.number().int().min(1).max(7))
      .min(1, 'Choose at least one day.')
      .refine((days) => new Set(days).size === days.length, 'Days must not repeat.')
      .transform((days) => days.toSorted((a, b) => a - b)),
  }),
  target: z.strictObject({
    value: z.number().positive().max(100_000),
    unit: z.string().trim().min(1).max(20),
  }),
};

export const createHabitSchema = z.strictObject({
  ...fields,
  target: fields.target.default({ value: 1, unit: 'times' }),
});

export const updateHabitSchema = z
  .strictObject({ ...fields, archived: z.boolean() })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'Send at least one field to change.');

export const listHabitsSchema = z.strictObject({
  includeArchived: z.enum(['true', 'false']).default('false'),
});
