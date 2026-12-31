import mongoose from 'mongoose';
import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { isoWeekday, toLocalDate } from '../../shared/local-date.js';
import { habitReward } from '../rewards/rules.js';
import { withRewards } from '../rewards/service.js';
import { getToday } from '../users/service.js';
import { Habit } from './model.js';
import { HabitRecord } from './record-model.js';

const MAX_ACTIVE_HABITS = 100;

function toHabit(habit) {
  return {
    id: habit.id,
    pillar: habit.pillar,
    title: habit.title,
    schedule: { daysOfWeek: [...habit.schedule.daysOfWeek] },
    target: { value: habit.target.value, unit: habit.target.unit },
    startDate: habit.startDate,
    archived: habit.archivedAt !== null,
  };
}

function toRecord(record) {
  return { localDate: record.localDate, status: record.status, value: record.value ?? null };
}

async function findHabit(userId, habitId) {
  const habit = mongoose.isObjectIdOrHexString(habitId)
    ? await Habit.findOne({ _id: habitId, userId })
    : null;
  if (!habit) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Habit not found.');
  return habit;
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
  const startDate = input.startDate ?? (await getToday(userId)).today;
  return toHabit(await Habit.create({ ...input, startDate, userId }));
}

export async function updateHabit(userId, habitId, { archived, ...changes }) {
  const habit = await findHabit(userId, habitId);
  habit.set(changes);
  if (archived === true) habit.archivedAt ??= new Date();
  if (archived === false && habit.archivedAt) {
    await requireRoom(userId);
    habit.archivedAt = null;
  }
  return toHabit(await habit.save());
}

const rewardSource = (habit, localDate) => ({
  sourceType: 'habit',
  sourceId: `${habit.id}:${localDate}`,
  title: habit.title,
});

// Replaces the whole record for that day, so repeating a request changes nothing.
export async function saveRecord(userId, habitId, localDate, { status, value }) {
  const habit = await findHabit(userId, habitId);
  if (localDate > (await getToday(userId)).today) {
    throw new AppError(400, ERROR_CODES.VALIDATION_FAILED, 'You cannot record a future day.', [
      { path: 'localDate', message: 'Must not be in the future.' },
    ]);
  }
  const change =
    value === undefined ? { $set: { status }, $unset: { value: 1 } } : { $set: { status, value } };
  return withRewards(userId, async ({ session, setReward }) => {
    const record = await HabitRecord.findOneAndUpdate(
      { userId, habitId: habit._id, localDate },
      change,
      { upsert: true, returnDocument: 'after', runValidators: true, session },
    );
    await setReward({ ...rewardSource(habit, localDate), ...habitReward(status) });
    return toRecord(record);
  });
}

export async function clearRecord(userId, habitId, localDate) {
  const habit = await findHabit(userId, habitId);
  await withRewards(userId, async ({ session, setReward }) => {
    await HabitRecord.deleteOne({ userId, habitId: habit._id, localDate }, { session });
    await setReward({ ...rewardSource(habit, localDate), ...habitReward(null) });
  });
}

function isScheduled(habit, localDate, timezone) {
  const archivedOn = habit.archivedAt && toLocalDate(habit.archivedAt, timezone);
  return (
    localDate >= habit.startDate &&
    (!archivedOn || localDate < archivedOn) &&
    habit.schedule.daysOfWeek.includes(isoWeekday(localDate))
  );
}

// Habits scheduled that day, plus any others the user recorded anyway.
export async function getHabitsForDate(userId, localDate, timezone) {
  const [habits, records] = await Promise.all([
    Habit.find({ userId }).sort({ createdAt: 1, _id: 1 }),
    HabitRecord.find({ userId, localDate }),
  ]);
  const recordByHabit = new Map(records.map((record) => [record.habitId.toString(), record]));

  return habits
    .map((habit) => {
      const { id, pillar, title, target } = toHabit(habit);
      const record = recordByHabit.get(id);
      const scheduled = isScheduled(habit, localDate, timezone);
      return { id, pillar, title, target, scheduled, record: record ? toRecord(record) : null };
    })
    .filter(({ scheduled, record }) => scheduled || record);
}
