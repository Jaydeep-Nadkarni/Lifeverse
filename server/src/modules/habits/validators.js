import { z } from 'zod';
import { PILLARS } from '../../constants.js';
import { localDateSchema } from '../../shared/schemas.js';
import { RECORD_STATUSES } from './record-model.js';
import { EXERCISES, EXERCISE_UNITS, GROWING_KINDS, KINDS, SESSIONS } from './rules.js';

const MAX_TARGET = 1_000_000_000;

const exerciseSchema = z.strictObject({
  name: z.string().trim().min(1).max(40),
  quantity: z.number().positive().max(100_000),
  unit: z.enum(EXERCISE_UNITS),
  notes: z.string().trim().max(200).optional(),
});
export const exercisesSchema = z.array(exerciseSchema).max(30);

export const isTimeOfDay = (value) => Number.isInteger(value) && value < 24 * 60;

const fields = {
  pillar: z.enum(PILLARS),
  title: z.string().trim().min(1).max(120),
  schedule: z.strictObject({
    daysOfWeek: z
      .array(z.number().int().min(1).max(7))
      .min(1, 'Choose at least one day.')
      .refine((days) => new Set(days).size === days.length, 'Days must not repeat.')
      .transform((days) => days.toSorted((a, b) => a - b)),
    timesPerWeek: z.number().int().min(1).max(6).nullable().optional(),
  }),
  target: z.strictObject({
    value: z.number().positive().max(MAX_TARGET),
    unit: z.string().trim().min(1).max(20),
  }),
  grows: z.boolean(),
  growthLimit: z.number().positive().max(MAX_TARGET).nullable(),
  private: z.boolean(),
  startDate: localDateSchema,
};

export const createHabitSchema = z
  .strictObject({
    ...fields,
    kind: z.enum(KINDS).default('check'),
    exercise: z.enum(EXERCISES).optional(),
    target: fields.target.default({ value: 1, unit: 'times' }),
    grows: fields.grows.default(false),
    growthLimit: fields.growthLimit.default(null),
    private: fields.private.default(false),
    startDate: fields.startDate.optional(),
  })
  .superRefine((goal, context) => {
    const problem = (path, message) => context.addIssue({ code: 'custom', path: [path], message });
    if ((goal.kind === 'camera') !== Boolean(goal.exercise)) {
      problem('exercise', 'Only a goal counted by the camera has an exercise, and it needs one.');
    }
    if (goal.grows && !GROWING_KINDS.includes(goal.kind)) {
      problem('grows', 'This kind of goal cannot grow by itself.');
    }
    if (goal.kind === 'sessions' && goal.target.value !== SESSIONS.length) {
      problem('target', `A day has ${SESSIONS.length} check-ins.`);
    }
    if (goal.kind === 'wake' && !isTimeOfDay(goal.target.value)) {
      problem('target', 'Must be a time of day, in minutes after midnight.');
    }
  });

// The kind stays, because the records of the past would lose their meaning.
export const updateHabitSchema = z
  .strictObject({ ...fields, archived: z.boolean() })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'Send at least one field to change.');

export const listHabitsSchema = z.strictObject({
  includeArchived: z.enum(['true', 'false']).default('false'),
});

export const saveRecordSchema = z
  .strictObject({
    status: z.enum(RECORD_STATUSES),
    value: z.number().min(0).max(MAX_TARGET),
    sessions: z
      .array(
        z
          .number()
          .int()
          .min(0)
          .max(SESSIONS.length - 1),
      )
      .refine((sessions) => new Set(sessions).size === sessions.length, 'Must not repeat.'),
    place: z.enum(['gym', 'home']),
    exercises: exercisesSchema,
    source: z.literal('camera'),
  })
  .partial()
  .refine(
    ({ status, value, sessions, place }) =>
      [status, value, sessions, place].some((field) => field !== undefined),
    'Say what was done.',
  );

export const proofSchema = z.strictObject({
  url: z.string().trim().min(1).max(500),
});
