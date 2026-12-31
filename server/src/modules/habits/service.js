import mongoose from 'mongoose';
import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { Habit } from './model.js';

const MAX_ACTIVE_HABITS = 100;

function toHabit(habit) {
  return {
    id: habit.id,
    pillar: habit.pillar,
    title: habit.title,
    schedule: { daysOfWeek: [...habit.schedule.daysOfWeek] },
    target: { value: habit.target.value, unit: habit.target.unit },
    archived: habit.archivedAt !== null,
  };
}

async function requireRoom(userId) {
  if ((await Habit.countDocuments({ userId, archivedAt: null })) >= MAX_ACTIVE_HABITS) {
    throw new AppError(
      409,
      ERROR_CODES.CONFLICT,
      `You can have up to ${MAX_ACTIVE_HABITS} active habits. Archive one first.`,
    );
  }
}

export async function listHabits(userId, { includeArchived = false } = {}) {
  const filter = includeArchived ? { userId } : { userId, archivedAt: null };
  return (await Habit.find(filter).sort({ createdAt: 1, _id: 1 })).map(toHabit);
}

export async function createHabit(userId, input) {
  await requireRoom(userId);
  return toHabit(await Habit.create({ ...input, userId }));
}

export async function updateHabit(userId, habitId, { archived, ...changes }) {
  const habit = mongoose.isObjectIdOrHexString(habitId)
    ? await Habit.findOne({ _id: habitId, userId })
    : null;
  if (!habit) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Habit not found.');

  habit.set(changes);
  if (archived === true) habit.archivedAt ??= new Date();
  if (archived === false && habit.archivedAt) {
    await requireRoom(userId);
    habit.archivedAt = null;
  }
  return toHabit(await habit.save());
}
