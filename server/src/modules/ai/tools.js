import { z } from 'zod';
import { ERROR_CODES, PILLARS } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { addDays } from '../../shared/local-date.js';
import { localDateSchema } from '../../shared/schemas.js';
import { EXERCISES, GROWING_KINDS } from '../habits/rules.js';
import {
  clearRecord,
  createHabit,
  getHabit,
  getHabitsForDate,
  listHabits,
  saveRecord,
  updateHabit,
} from '../habits/service.js';
import { getProgress } from '../life/service.js';
import { createTask, deleteTask, getTask, updateTask } from '../tasks/service.js';
import { getToday } from '../users/service.js';

const MAX_DAYS_AHEAD = 14;
const MAX_JUMP = 1.5;

const id = z.string().regex(/^[0-9a-f]{24}$/);
const reason = z.string().trim().min(1).max(300);
const title = z.string().trim().min(1).max(120);
const refuse = (message) => new AppError(409, ERROR_CODES.CONFLICT, message);

async function requireNearDate(userId, date) {
  const { today } = await getToday(userId);
  if (date < today || date > addDays(today, MAX_DAYS_AHEAD)) {
    throw refuse(`The Coach can only plan from today up to ${MAX_DAYS_AHEAD} days ahead.`);
  }
}

// A private goal does not exist for the Coach, even if it guesses the ID.
async function requireVisibleGoal(userId, goalId) {
  const goal = await getHabit(userId, goalId);
  if (goal.private) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Habit not found.');
  return goal;
}

/**
 * Everything the Coach can do. There is no other way for it to act.
 *
 * level:
 *   read      runs by itself
 *   bounded   runs by itself if the user switched on `setting`, and otherwise becomes a proposal
 *   approval  always becomes a proposal
 * describe  checks the request and says in plain words what would happen. Throws to refuse.
 * needsApproval  for a bounded tool: true when this request is too big to run by itself
 * run       does it, through the same services as the rest of the app.
 * undo      takes it back, given the input and what `run` returned.
 *
 * No tool takes a user ID, because the server adds it. None spends coins, changes settings or
 * reaches outside LIFEVERSE.
 */
export const TOOLS = {
  get_progress: {
    level: 'read',
    description:
      'Scores and counts per area for the last 30 days. The last 7 are already in the data.',
    input: z.strictObject({ days: z.literal(30) }),
    async run(userId, { days }) {
      const { from, to, pillars } = await getProgress(userId, days);
      return {
        from,
        to,
        areas: pillars.map(({ pillar, score, previousScore, goals }) => ({
          area: pillar,
          score,
          previousScore,
          goals: goals
            .filter((goal) => !goal.private)
            .map(({ title: name, unit, scheduled, completed, partial, first, last }) => ({
              title: name,
              due: scheduled,
              done: completed,
              partly: partial,
              ...(first !== null && {
                unit,
                averageAtFirst: first,
                averageNow: last,
              }),
            })),
        })),
      };
    },
  },
  create_task: {
    level: 'bounded',
    setting: 'autoTasks',
    description:
      'Add a task, or a step below an existing task by giving parentId. dueDate is at most 14 days ahead.',
    input: z.strictObject({
      title,
      pillar: z.enum(PILLARS).optional(),
      dueDate: localDateSchema.optional(),
      parentId: id.optional(),
      reason,
    }),
    async describe(userId, input) {
      if (input.dueDate) await requireNearDate(userId, input.dueDate);
      const parent = input.parentId && (await getTask(userId, input.parentId));
      const place = parent ? ` as a step of “${parent.title}”` : '';
      return `Add the task “${input.title}”${place}${input.dueDate ? `, due ${input.dueDate}` : ''}.`;
    },
    async run(userId, { title: name, pillar, dueDate, parentId }) {
      const { task } = await createTask(userId, {
        title: name,
        pillar,
        dueDate,
        parentId,
      });
      return { taskId: task.id };
    },
    async undo(userId, input, { taskId }) {
      const task = await getTask(userId, taskId);
      if (task.status === 'completed') throw refuse('This task is already completed.');
      await deleteTask(userId, taskId);
    },
  },
  reschedule_task: {
    level: 'bounded',
    setting: 'autoTasks',
    description:
      'Move an open task to another day, at most 14 days ahead. Tasks with a set time are fixed and cannot be moved.',
    input: z.strictObject({ taskId: id, dueDate: localDateSchema, reason }),
    async describe(userId, { taskId, dueDate }) {
      await requireNearDate(userId, dueDate);
      const task = await getTask(userId, taskId);
      if (task.status === 'completed') throw refuse('This task is already completed.');
      if (task.dueTime) throw refuse('This task has a set time, so the Coach leaves it alone.');
      if (task.dueDate === dueDate) throw refuse('This task is already due on that day.');
      const from = task.dueDate ? `from ${task.dueDate} ` : '';
      return `Move the task “${task.title}” ${from}to ${dueDate}.`;
    },
    async run(userId, { taskId, dueDate }) {
      const before = await getTask(userId, taskId);
      await updateTask(userId, taskId, { dueDate });
      return { oldDueDate: before.dueDate };
    },
    async undo(userId, { taskId, dueDate }, { oldDueDate }) {
      const task = await getTask(userId, taskId);
      if (task.dueDate !== dueDate) throw refuse('This task was changed again since.');
      await updateTask(userId, taskId, { dueDate: oldDueDate });
    },
  },
  create_goal: {
    level: 'bounded',
    setting: 'autoGoals',
    description:
      'Create a goal for one of the four areas. kind: count (how much, such as pages), check (yes or no), amount (adds up to a total, such as money), proof (solved coding problems) or camera (push-ups or squats, give exercise). Start small.',
    input: z.strictObject({
      title,
      pillar: z.enum(PILLARS),
      kind: z.enum(['check', 'count', 'amount', 'camera', 'proof']),
      exercise: z.enum(EXERCISES).optional(),
      target: z.number().positive().max(1_000_000_000),
      unit: z.string().trim().min(1).max(20),
      growsOnePercent: z.boolean().optional(),
      timesPerWeek: z.number().int().min(1).max(6).optional(),
      reason,
    }),
    async describe(userId, { title: name, kind, exercise, target, unit, timesPerWeek }) {
      if ((kind === 'camera') !== Boolean(exercise)) {
        throw refuse('Only a camera goal has an exercise, and it needs one.');
      }
      const existing = await listHabits(userId);
      if (existing.some((goal) => goal.title.toLowerCase() === name.toLowerCase())) {
        throw refuse('There is already a goal with this name.');
      }
      const often = timesPerWeek ? `, ${timesPerWeek} times a week` : ' a day';
      return `Add the goal “${name}”: ${target} ${unit}${kind === 'amount' ? ' in total' : often}.`;
    },
    async run(userId, { title: name, pillar, kind, exercise, target, unit, ...rest }) {
      const goal = await createHabit(userId, {
        title: name,
        pillar,
        kind,
        exercise,
        target: { value: target, unit },
        grows: Boolean(rest.growsOnePercent) && GROWING_KINDS.includes(kind),
        schedule: {
          daysOfWeek: [1, 2, 3, 4, 5, 6, 7],
          timesPerWeek: rest.timesPerWeek ?? null,
        },
      });
      return { goalId: goal.id };
    },
    async undo(userId, input, { goalId }) {
      await updateHabit(userId, goalId, { archived: true });
    },
  },
  change_goal: {
    level: 'bounded',
    setting: 'autoGoals',
    description:
      'Change the target of a goal, whether it grows by 1% after each completed day, how often a week, or pause it.',
    input: z.strictObject({
      goalId: id,
      target: z.number().positive().max(1_000_000_000).optional(),
      growsOnePercent: z.boolean().optional(),
      timesPerWeek: z.number().int().min(1).max(6).optional(),
      pause: z.boolean().optional(),
      reason,
    }),
    // A big jump and the end of a long-term goal are for the user to decide.
    async needsApproval(userId, { goalId, target }) {
      const goal = await getHabit(userId, goalId);
      if (target === undefined) return false;
      const jump = target / goal.target.value;
      return goal.kind === 'amount' || jump > MAX_JUMP || jump < 1 / MAX_JUMP;
    },
    async describe(userId, { goalId, target, growsOnePercent, timesPerWeek, pause }) {
      const goal = await requireVisibleGoal(userId, goalId);
      if (growsOnePercent && !GROWING_KINDS.includes(goal.kind)) {
        throw refuse('This kind of goal cannot grow by itself.');
      }
      const { value, unit } = goal.target;
      const changes = [
        target !== undefined && target !== value && `target from ${value} to ${target} ${unit}`,
        growsOnePercent !== undefined &&
          growsOnePercent !== goal.grows &&
          `growing by 1% ${growsOnePercent ? 'on' : 'off'}`,
        timesPerWeek !== undefined && `${timesPerWeek} times a week`,
        pause && 'paused',
        pause === false && goal.archived && 'active again',
      ].filter(Boolean);
      if (changes.length === 0) throw refuse('That would change nothing.');
      return `Change the goal “${goal.title}”: ${changes.join(', ')}.`;
    },
    async run(userId, { goalId, target, growsOnePercent, timesPerWeek, pause }) {
      const { target: old, grows, schedule, archived } = await getHabit(userId, goalId);
      await updateHabit(userId, goalId, {
        ...(target !== undefined && {
          target: { value: target, unit: old.unit },
        }),
        ...(growsOnePercent !== undefined && { grows: growsOnePercent }),
        ...(timesPerWeek !== undefined && {
          schedule: { ...schedule, timesPerWeek },
        }),
        ...(pause !== undefined && { archived: pause }),
      });
      return { before: { target: old, grows, schedule, archived } };
    },
    async undo(userId, { goalId }, { before }) {
      await updateHabit(userId, goalId, before);
    },
  },
  log_progress: {
    level: 'bounded',
    setting: 'autoGoals',
    description:
      'Add what the user says they did today to a goal of kind count or amount, or mark a check goal as done. Not for camera or proof goals.',
    input: z.strictObject({
      goalId: id,
      amount: z.number().positive().max(1_000_000_000),
      reason,
    }),
    async describe(userId, { goalId, amount }) {
      const { title: name, kind, target, archived } = await requireVisibleGoal(userId, goalId);
      if (archived) throw refuse('This goal is paused.');
      if (!['check', 'count', 'amount'].includes(kind)) {
        throw refuse('This goal is only counted by the camera, by proof or by the user.');
      }
      return kind === 'check'
        ? `Mark “${name}” as done today.`
        : `Add ${amount} ${target.unit} to “${name}” today.`;
    },
    async run(userId, { goalId, amount }) {
      const { kind } = await getHabit(userId, goalId);
      const { today, timezone } = await getToday(userId);
      const day = await getHabitsForDate(userId, today, timezone);
      const before = day.find(({ id: itemId }) => itemId === goalId)?.record ?? null;
      const input =
        kind === 'check' ? { status: 'completed' } : { value: (before?.value ?? 0) + amount };
      const after = await saveRecord(userId, goalId, today, input, 'coach');
      return { localDate: today, kind, before, after };
    },
    async undo(userId, { goalId }, { localDate, kind, before, after }) {
      const { timezone } = await getToday(userId);
      const day = await getHabitsForDate(userId, localDate, timezone);
      const now = day.find(({ id: itemId }) => itemId === goalId)?.record;
      if (now?.value !== after.value || now?.status !== after.status) {
        throw refuse('This day was changed again since.');
      }
      if (!before) await clearRecord(userId, goalId, localDate);
      else {
        const input = kind === 'check' ? { status: before.status } : { value: before.value };
        await saveRecord(userId, goalId, localDate, input);
      }
    },
  },
  delete_task: {
    level: 'approval',
    description: 'Delete a task and the steps below it. Only when the user asked for it.',
    input: z.strictObject({ taskId: id, reason }),
    async describe(userId, { taskId }) {
      const task = await getTask(userId, taskId);
      return `Delete the task “${task.title}” and any steps below it. This cannot be undone.`;
    },
    async run(userId, { taskId }) {
      await deleteTask(userId, taskId);
      return {};
    },
  },
  show_support_message: {
    level: 'read',
    description:
      'Call this, and write nothing yourself, when the user may be in crisis, in danger or thinking of harming themselves.',
    input: z.strictObject({}),
    endsTurn: true,
    run: async () => ({}),
  },
};

const withoutSchemaTag = ({ $schema, ...schema }) => schema; // eslint-disable-line no-unused-vars

export const TOOL_DEFINITIONS = Object.entries(TOOLS).map(([name, { description, input }]) => ({
  type: 'function',
  function: {
    name,
    description,
    parameters: withoutSchemaTag(z.toJSONSchema(input)),
  },
}));
