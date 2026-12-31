import mongoose from 'mongoose';
import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { getToday } from '../users/service.js';
import { Task } from './model.js';

const DUPLICATE_KEY = 11000;
const MAX_DAY_TASKS = 100;

function toTask(task) {
  return {
    id: task.id,
    title: task.title,
    notes: task.notes,
    pillar: task.pillar,
    dueDate: task.dueDate,
    status: task.status,
    completedAt: task.completedAt?.toISOString() ?? null,
  };
}

const notFound = () => new AppError(404, ERROR_CODES.NOT_FOUND, 'Task not found.');

// Newest first. The cursor is the last ID of the previous page.
export async function listTasks(userId, { status, cursor, limit }) {
  const filter = { userId, status, ...(cursor && { _id: { $lt: cursor } }) };
  const found = await Task.find(filter)
    .sort({ _id: -1 })
    .limit(limit + 1);
  const page = found.slice(0, limit);
  return { tasks: page.map(toTask), nextCursor: found.length > limit ? page.at(-1).id : null };
}

// Repeating a request with the same clientId returns the first task instead of a copy.
export async function createTask(userId, input) {
  try {
    return { task: toTask(await Task.create({ ...input, userId })), created: true };
  } catch (error) {
    if (error.code !== DUPLICATE_KEY || !input.clientId) throw error;
    const existing = await Task.findOne({ userId, clientId: input.clientId });
    if (!existing) throw error;
    return { task: toTask(existing), created: false };
  }
}

export async function updateTask(userId, taskId, { status, ...changes }) {
  const task = mongoose.isObjectIdOrHexString(taskId)
    ? await Task.findOne({ _id: taskId, userId })
    : null;
  if (!task) throw notFound();

  task.set(changes);
  if (status && status !== task.status) {
    const completed = status === 'completed';
    task.set({
      status,
      completedAt: completed ? new Date() : null,
      completedOn: completed ? (await getToday(userId)).today : null,
    });
  }
  return toTask(await task.save());
}

export async function deleteTask(userId, taskId) {
  const deleted =
    mongoose.isObjectIdOrHexString(taskId) && (await Task.findOneAndDelete({ _id: taskId, userId }));
  if (!deleted) throw notFound();
}

export async function getTasksForDate(userId, localDate) {
  const open = { userId, status: 'open' };
  const [due, overdue, completed] = await Promise.all([
    Task.find({ ...open, dueDate: localDate })
      .sort({ _id: 1 })
      .limit(MAX_DAY_TASKS),
    Task.find({ ...open, dueDate: { $lt: localDate, $type: 'string' } })
      .sort({ dueDate: 1, _id: 1 })
      .limit(MAX_DAY_TASKS),
    Task.countDocuments({ userId, completedOn: localDate }),
  ]);
  return { due: due.map(toTask), overdue: overdue.map(toTask), completed };
}
