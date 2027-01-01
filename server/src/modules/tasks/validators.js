import { z } from 'zod';
import { PILLARS } from '../../constants.js';
import { localDateSchema, timeSchema } from '../../shared/schemas.js';

const fields = {
  title: z.string().trim().min(1).max(200),
  notes: z.string().max(5000),
  pillar: z.enum(PILLARS).nullable(),
  dueDate: localDateSchema.nullable(),
  dueTime: timeSchema.nullable(),
};

export const createTaskSchema = z.strictObject({
  title: fields.title,
  notes: fields.notes.optional(),
  pillar: fields.pillar.optional(),
  dueDate: fields.dueDate.optional(),
  dueTime: fields.dueTime.optional(),
  parentId: z
    .string()
    .regex(/^[0-9a-f]{24}$/, 'Must be the ID of a task.')
    .optional(),
  clientId: z.uuid().optional(),
});

export const updateTaskSchema = z
  .strictObject({ ...fields, status: z.enum(['open', 'completed']) })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'Send at least one field to change.');

export const remindersSchema = z.strictObject({
  days: z.coerce.number().int().min(1).max(7).default(1),
});

export const listTasksSchema = z.strictObject({
  status: z.enum(['open', 'completed']).default('open'),
  cursor: z
    .string()
    .regex(/^[0-9a-f]{24}$/, 'Must be a cursor from an earlier page.')
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
