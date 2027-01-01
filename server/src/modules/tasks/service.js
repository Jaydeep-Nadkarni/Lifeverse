import mongoose from 'mongoose';
import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { addDays, toInstant } from '../../shared/local-date.js';
import { taskReward, taskWorth } from '../rewards/rules.js';
import { withRewards } from '../rewards/service.js';
import { getToday } from '../users/service.js';
import { Task } from './model.js';

const DUPLICATE_KEY = 11000;
const MAX_DAY_TASKS = 100;
const MAX_SUBTASKS = 50;
const MAX_DEPTH = 2;

function toTask(task) {
  return {
    id: task.id,
    parentId: task.parentId?.toString() ?? null,
    title: task.title,
    notes: task.notes,
    pillar: task.pillar,
    dueDate: task.dueDate,
    dueTime: task.dueTime ?? null,
    status: task.status,
    difficulty: task.difficulty,
    coins: taskWorth(task).coins,
    completedAt: task.completedAt?.toISOString() ?? null,
  };
}

const notFound = () => new AppError(404, ERROR_CODES.NOT_FOUND, 'Task not found.');
const conflict = (message) => new AppError(409, ERROR_CODES.CONFLICT, message);

// Adds `subtasks`, oldest first, to each of the tasks.
async function withSubtasks(userId, tasks) {
  const rootIds = tasks.map((task) => task.rootId ?? task._id);
  const below = await Task.find({ userId, rootId: { $in: rootIds } }).sort({
    _id: 1,
  });
  const nest = (task) => ({
    ...toTask(task),
    subtasks: below.filter(({ parentId }) => parentId?.equals(task._id)).map(nest),
  });
  return tasks.map(nest);
}

// Top tasks with everything below them, newest first. The cursor is the last ID of the last page.
export async function listTasks(userId, { status, cursor, limit }) {
  const filter = {
    userId,
    status,
    parentId: null,
    ...(cursor && { _id: { $lt: cursor } }),
  };
  const found = await Task.find(filter)
    .sort({ _id: -1 })
    .limit(limit + 1);
  const page = found.slice(0, limit);
  return {
    tasks: await withSubtasks(userId, page),
    nextCursor: found.length > limit ? page.at(-1).id : null,
  };
}

function requireDateForTime(task) {
  if (!task.dueTime || task.dueDate) return;
  throw new AppError(400, ERROR_CODES.VALIDATION_FAILED, 'A time needs a due date.', [
    { path: 'dueTime', message: 'Needs a due date.' },
  ]);
}

async function createSubtask(userId, { parentId, ...input }) {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      // Writing the parent stops it from being deleted at the same moment.
      const parent = await Task.findOneAndUpdate(
        { _id: parentId, userId },
        { $currentDate: { updatedAt: true } },
        { session },
      );
      if (!parent) throw notFound();
      if (parent.depth >= MAX_DEPTH) throw conflict('Subtasks can only go two levels deep.');
      if ((await Task.countDocuments({ userId, parentId }).session(session)) >= MAX_SUBTASKS) {
        throw conflict(`A task can have up to ${MAX_SUBTASKS} subtasks.`);
      }
      const place = {
        parentId,
        rootId: parent.rootId ?? parent._id,
        depth: parent.depth + 1,
      };
      const pillar = input.pillar ?? parent.pillar;
      const [task] = await Task.create([{ ...input, ...place, pillar, userId }], { session });
      return task;
    });
  } finally {
    await session.endSession();
  }
}

// Repeating a request with the same clientId returns the first task instead of a copy.
export async function createTask(userId, input) {
  requireDateForTime(input);
  try {
    const task = input.parentId
      ? await createSubtask(userId, input)
      : await Task.create({ ...input, userId });
    return { task: { ...toTask(task), subtasks: [] }, created: true };
  } catch (error) {
    if (error.code !== DUPLICATE_KEY || !input.clientId) throw error;
    const existing = await Task.findOne({ userId, clientId: input.clientId });
    if (!existing) throw error;
    const [task] = await withSubtasks(userId, [existing]);
    return { task, created: false };
  }
}

async function findTask(userId, taskId, session = null) {
  const task = mongoose.isObjectIdOrHexString(taskId)
    ? await Task.findOne({ _id: taskId, userId }).session(session)
    : null;
  if (!task) throw notFound();
  return task;
}

export async function getTask(userId, taskId) {
  return toTask(await findTask(userId, taskId));
}

function change(task, changes) {
  // Another task now, so it is rated again. What was completed stays as it was.
  if (changes.title && changes.title !== task.title && task.status === 'open') {
    task.difficulty = null;
  }
  task.set(changes);
  // Clearing the date clears the time with it.
  if (changes.dueDate === null && !changes.dueTime) task.dueTime = null;
  requireDateForTime(task);
}

export async function updateTask(userId, taskId, { status, ...changes }) {
  const found = await findTask(userId, taskId);
  if (!status || status === found.status) {
    change(found, changes);
    const [task] = await withSubtasks(userId, [await found.save()]);
    return task;
  }

  const { today } = await getToday(userId);
  const saved = await withRewards(userId, async ({ session, setReward }) => {
    const task = await findTask(userId, taskId, session);
    change(task, changes);
    if (task.status !== status) {
      const completed = status === 'completed';
      task.set({
        status,
        completedAt: completed ? new Date() : null,
        completedOn: completed ? today : null,
      });
    }
    await task.save({ session });
    const { id, title, pillar } = task;
    await setReward({
      sourceType: 'task',
      sourceId: id,
      title,
      pillar,
      ...taskReward(task),
    });
    return task;
  });
  const [task] = await withSubtasks(userId, [saved]);
  return task;
}

// Everything below the task goes with it. Rewards already earned stay.
export async function deleteTask(userId, taskId) {
  if (!mongoose.isObjectIdOrHexString(taskId)) throw notFound();
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      if (!(await Task.findOneAndDelete({ _id: taskId, userId }, { session }))) throw notFound();
      const children = await Task.find({ userId, parentId: taskId }, '_id').session(session);
      const ids = children.map(({ _id }) => _id);
      await Task.deleteMany(
        { userId, $or: [{ _id: { $in: ids } }, { parentId: { $in: ids } }] },
        { session },
      );
    });
  } finally {
    await session.endSession();
  }
}

// Tasks with a time come first, in the order of the day.
const byTime = (a, b) => (a.dueTime ?? '99').localeCompare(b.dueTime ?? '99');

export async function getTasksForDate(userId, localDate) {
  const open = { userId, status: 'open' };
  const parent = { path: 'parentId', select: 'title' };
  const [due, overdue, completed] = await Promise.all([
    Task.find({ ...open, dueDate: localDate })
      .sort({ _id: 1 })
      .limit(MAX_DAY_TASKS)
      .populate(parent),
    Task.find({ ...open, dueDate: { $lt: localDate, $type: 'string' } })
      .sort({ dueDate: 1, _id: 1 })
      .limit(MAX_DAY_TASKS)
      .populate(parent),
    Task.countDocuments({ userId, completedOn: localDate }),
  ]);
  const toDayTask = (task) => ({
    ...toTask(task),
    parentId: task.parentId?.id ?? null,
    parentTitle: task.parentId?.title ?? null,
  });
  return {
    due: due.map(toDayTask).sort(byTime),
    overdue: overdue.map(toDayTask),
    completed,
  };
}

// Open tasks whose time is still to come today.
// Of today, or also of the days after it.
export async function listReminders(userId, days) {
  const { today, timezone } = await getToday(userId);
  const found = await Task.find({
    userId,
    status: 'open',
    dueDate: { $gte: today, $lt: addDays(today, days) },
    dueTime: { $type: 'string' },
  });
  return found
    .map(({ id, title, dueDate, dueTime }) => {
      // Time left, so that a wrong clock on the device does not matter.
      const inMs = toInstant(dueDate, dueTime, timezone).getTime() - Date.now();
      return { id, title, dueDate, dueTime, inMs };
    })
    .filter(({ inMs }) => inMs > 0)
    .sort((a, b) => a.inMs - b.inMs);
}

// Open top tasks without a difficulty, newest first.
export async function listUnratedTasks(userId, limit) {
  const open = { userId, status: 'open', parentId: null, difficulty: null };
  const found = await Task.find(open).sort({ _id: -1 }).limit(limit);
  const steps = await Promise.all(found.map(({ _id }) => Task.countDocuments({ rootId: _id })));
  return found.map(({ id, title }, index) => ({ id, title, steps: steps[index] }));
}

// Returns the task, or null if it was changed, completed or rated in the meantime.
export async function setDifficulty(userId, { id, title }, difficulty) {
  const unrated = { _id: id, userId, title, status: 'open', difficulty: null };
  const task = await Task.findOneAndUpdate(
    unrated,
    { difficulty },
    { returnDocument: 'after', runValidators: true },
  );
  return task && toTask(task);
}

// For achievements: top tasks completed over the whole history.
export const getTaskTotal = (userId) =>
  Task.countDocuments({ userId, status: 'completed', parentId: null });

// Top tasks completed from one day to another, both included.
export const countCompletedTasks = (userId, from, to, timezone) =>
  Task.countDocuments({
    userId,
    parentId: null,
    status: 'completed',
    completedAt: {
      $gte: toInstant(from, '00:00', timezone),
      $lt: toInstant(addDays(to, 1), '00:00', timezone),
    },
  });

// How many tasks were due in that time, and how many of them are done.
export async function countDueTasks(userId, from, to) {
  const due = { userId, parentId: null, dueDate: { $gte: from, $lte: to } };
  const [all, done] = await Promise.all([
    Task.countDocuments(due),
    Task.countDocuments({ ...due, status: 'completed' }),
  ]);
  return { all, done };
}
