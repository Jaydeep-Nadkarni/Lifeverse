import mongoose from 'mongoose';
import { ERROR_CODES, PILLARS } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import {
  addDays,
  isoWeekday,
  listDays,
  minutesOfDay,
  toInstant,
  toLocalDate,
} from '../../shared/local-date.js';
import { habitReward } from '../rewards/rules.js';
import { withRewards } from '../rewards/service.js';
import { claimStarterGoals, getToday } from '../users/service.js';
import { Habit } from './model.js';
import { GoalProof } from './proof-model.js';
import { AT_HOME, HabitRecord } from './record-model.js';
import {
  GROWING_KINDS,
  SESSIONS,
  STARTER_GOALS,
  STARTER_VERSION,
  WAKE_FROM,
  growthLimitOf,
  statusFor,
  targetFor,
} from './rules.js';
import { isTimeOfDay } from './validators.js';

const MAX_ACTIVE_HABITS = 100;
const CLOCK_TOLERANCE_MINUTES = 5;
// What to suggest at the gym comes from the last times there.
const GYM_DAYS_READ = 10;
const MAX_RECENT = 8;
const GYM_PAGE = 20;

const conflict = (message) => new AppError(409, ERROR_CODES.CONFLICT, message);
const invalid = (path, message) =>
  new AppError(400, ERROR_CODES.VALIDATION_FAILED, message, [{ path, message }]);

function toHabit(habit) {
  const { daysOfWeek, timesPerWeek } = habit.schedule;
  return {
    id: habit.id,
    pillar: habit.pillar,
    title: habit.title,
    kind: habit.kind,
    exercise: habit.exercise ?? null,
    schedule: {
      daysOfWeek: [...daysOfWeek],
      timesPerWeek: timesPerWeek ?? null,
    },
    target: { value: habit.target.value, unit: habit.target.unit },
    grows: habit.grows,
    growthLimit: habit.grows ? growthLimitOf(habit) : null,
    private: habit.private,
    startDate: habit.startDate,
    archived: habit.archivedAt !== null,
  };
}

function toRecord(record) {
  return {
    localDate: record.localDate,
    status: record.status,
    value: record.value ?? null,
    ...(record.sessions && { sessions: [...record.sessions] }),
    ...(record.exercises && {
      exercises: record.exercises.map(({ name, quantity, unit, notes }) => ({
        name,
        quantity,
        unit,
        ...(notes && { notes }),
      })),
    }),
  };
}

const DONE = { $in: ['completed', 'partial'] };

async function findHabit(userId, habitId, session = null) {
  const habit = mongoose.isObjectIdOrHexString(habitId)
    ? await Habit.findOne({ _id: habitId, userId }).session(session)
    : null;
  if (!habit) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Habit not found.');
  return habit;
}

async function requireRoom(userId) {
  if ((await Habit.countDocuments({ userId, archivedAt: null })) >= MAX_ACTIVE_HABITS) {
    throw conflict(`You can have up to ${MAX_ACTIVE_HABITS} active habits. Archive one first.`);
  }
}

export async function listHabits(userId, { includeArchived = false } = {}) {
  const filter = includeArchived ? { userId } : { userId, archivedAt: null };
  return (await Habit.find(filter).sort({ createdAt: 1, _id: 1 })).map(toHabit);
}

export async function getHabit(userId, habitId) {
  return toHabit(await findHabit(userId, habitId));
}

export async function createHabit(userId, input) {
  await requireRoom(userId);
  const startDate = input.startDate ?? (await getToday(userId)).today;
  return toHabit(await Habit.create({ ...input, startDate, userId }));
}

// Gives a user the first goals once, however often this is asked.
export async function addStarterGoals(userId) {
  const { today: startDate } = await getToday(userId);
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const version = await claimStarterGoals(userId, STARTER_VERSION, session);
      if (version === null) return;
      const goals = STARTER_GOALS.filter(({ since }) => since > version).map((goal) => ({
        ...goal,
        startDate,
        userId,
      }));
      await Habit.create(goals, { session, ordered: true });
    });
  } finally {
    await session.endSession();
  }
  return listHabits(userId);
}

export async function updateHabit(userId, habitId, { archived, ...changes }) {
  const habit = await findHabit(userId, habitId);
  if (changes.grows && !GROWING_KINDS.includes(habit.kind)) {
    throw invalid('grows', 'This kind of goal cannot grow by itself.');
  }
  if (changes.target && habit.kind === 'sessions' && changes.target.value !== SESSIONS.length) {
    throw invalid('target', `A day has ${SESSIONS.length} check-ins.`);
  }
  if (changes.target && habit.kind === 'wake' && !isTimeOfDay(changes.target.value)) {
    throw invalid('target', 'Must be a time of day, in minutes after midnight.');
  }
  // A new target or a fresh start of the growth counts from today.
  const moved = changes.target && changes.target.value !== habit.target.value;
  if (moved || (changes.grows && !habit.grows)) {
    habit.growthFrom = (await getToday(userId)).today;
    if (moved && changes.growthLimit === undefined) habit.growthLimit = null;
  }
  habit.set(changes);
  if (archived === true) habit.archivedAt ??= new Date();
  if (archived === false && habit.archivedAt) {
    await requireRoom(userId);
    habit.archivedAt = null;
  }
  return toHabit(await habit.save());
}

// For each growing goal, how many steps it made before the day. See targetFor. Returns a function.
async function readGrowth(userId, habits, before) {
  const growing = habits.filter(({ grows }) => grows);
  if (growing.length === 0) return () => 0;
  const rows = await HabitRecord.find(
    {
      userId,
      habitId: { $in: growing.map(({ _id }) => _id) },
      status: DONE,
      localDate: { $lt: before },
    },
    'habitId localDate status',
  ).lean();
  return (habit) => {
    const own = rows.filter(
      ({ habitId, localDate }) =>
        habitId.equals(habit._id) && localDate >= (habit.growthFrom ?? habit.startDate),
    );
    const reached = own.filter(({ status }) => status === 'completed').length;
    return habit.kind === 'wake' ? Math.max(0, 2 * reached - own.length) : reached;
  };
}

const rewardSource = (habit, localDate) => ({
  sourceType: 'habit',
  sourceId: `${habit.id}:${localDate}`,
  title: habit.title,
  pillar: habit.pillar,
});

const hasStarted = (localDate, { from }, timezone) =>
  toInstant(localDate, from, timezone).getTime() <= Date.now();

function readWorkout({ place, exercises = [] }) {
  if (!place) throw invalid('place', 'Say where you trained.');
  if (place === 'home') return { status: AT_HOME };
  // At the gym, and nothing written down yet.
  const status = exercises.length > 0 ? 'completed' : 'partial';
  return { status, value: exercises.length, exercises };
}

function requireWakeTime(value, localDate, { today, timezone }) {
  if (!isTimeOfDay(value)) throw invalid('value', 'Must be a time of day.');
  if (value < WAKE_FROM) throw conflict('It is still night. You can check in from 3 am.');
  const now = minutesOfDay(new Date(), timezone);
  if (localDate === today && value > now + CLOCK_TOLERANCE_MINUTES) {
    throw conflict('That time is still to come.');
  }
}

// Turns what was sent into the fields of a record, or null when nothing is left to record.
function readInput(habit, localDate, input, { today, target, timezone }) {
  const { kind } = habit;
  const { status, value, sessions, source } = input;
  if (kind === 'gym') return readWorkout(input);
  if (input.place || input.exercises) throw invalid('place', 'This is not a workout.');
  if (kind === 'check') {
    if (!status || sessions || source) throw invalid('status', 'Say how it went.');
    return { status, ...(value !== undefined && { value }) };
  }
  if (kind === 'proof') throw conflict('This goal needs a link as proof.');
  if (status) {
    throw conflict('This goal is measured, so it cannot simply be ticked off. Use the website.');
  }

  if (kind === 'sessions') {
    if (!sessions) throw invalid('sessions', 'Send the check-ins.');
    if (sessions.some((index) => !hasStarted(localDate, SESSIONS[index], timezone))) {
      throw conflict('That part of the day has not started yet.');
    }
    const checked = sessions.toSorted((a, b) => a - b);
    const result = statusFor(kind, checked.length, target);
    return result && { status: result, value: checked.length, sessions: checked };
  }

  if (value === undefined || sessions) throw invalid('value', 'Say how much it was.');
  if (kind === 'camera' && source !== 'camera') throw conflict('The camera has to count this.');
  if (kind !== 'camera' && source) throw invalid('source', 'Nothing counts this by camera.');
  if (kind === 'camera' && !Number.isInteger(value)) throw invalid('value', 'Must be whole.');
  if (kind === 'wake') requireWakeTime(value, localDate, { today, timezone });
  const result = statusFor(kind, value, target);
  return result && { status: result, value };
}

async function writeRecord(userId, habit, localDate, fields, { session, setReward }) {
  const filter = { userId, habitId: habit._id, localDate };
  if (!fields) {
    await HabitRecord.deleteOne(filter, { session });
    await setReward({
      ...rewardSource(habit, localDate),
      ...habitReward(null),
    });
    return null;
  }
  const record = await HabitRecord.findOneAndReplace(
    filter,
    { ...filter, ...fields },
    { upsert: true, returnDocument: 'after', runValidators: true, session },
  );
  await setReward({
    ...rewardSource(habit, localDate),
    ...habitReward(fields.status),
  });
  return toRecord(record);
}

async function readDay(userId, habit, localDate) {
  const { today, timezone } = await getToday(userId);
  if (localDate > today) {
    throw new AppError(400, ERROR_CODES.VALIDATION_FAILED, 'You cannot record a future day.', [
      { path: 'localDate', message: 'Must not be in the future.' },
    ]);
  }
  const completedBefore = await readGrowth(userId, [habit], localDate);
  return { today, timezone, target: targetFor(habit, completedBefore(habit)) };
}

// Replaces the whole record for that day, so repeating a request changes nothing.
export async function saveRecord(userId, habitId, localDate, input, source = 'manual') {
  const habit = await findHabit(userId, habitId);
  const day = await readDay(userId, habit, localDate);
  const fields = readInput(habit, localDate, input, day);
  const full = fields && {
    ...fields,
    target: day.target,
    source: input.source ?? source,
  };
  return withRewards(userId, (tools) => writeRecord(userId, habit, localDate, full, tools));
}

export async function clearRecord(userId, habitId, localDate) {
  const habit = await findHabit(userId, habitId);
  if (habit.kind === 'proof') throw conflict('Remove the proof instead.');
  await withRewards(userId, (tools) => writeRecord(userId, habit, localDate, null, tools));
}

// Changes the accepted proofs of a day and counts them again.
async function changeProofs(userId, habit, localDate, change) {
  const { target } = await readDay(userId, habit, localDate);
  return withRewards(userId, async (tools) => {
    const { session } = tools;
    await change(session);
    const filter = { userId, habitId: habit._id, localDate };
    const value = await GoalProof.countDocuments(filter).session(session);
    const status = statusFor('proof', value, target);
    const fields = status && { status, value, target, source: 'proof' };
    return writeRecord(userId, habit, localDate, fields, tools);
  });
}

export async function requireProofGoal(userId, habitId) {
  const habit = await findHabit(userId, habitId);
  if (habit.kind !== 'proof') throw conflict('This goal does not need proof.');
  if (habit.archivedAt) throw conflict('Restore this goal first.');
  return toHabit(habit);
}

const alreadyUsed = () => conflict('This solution was already counted. Solve a new one.');

export async function requireNewProof(userId, contentHash) {
  if (await GoalProof.exists({ userId, contentHash })) throw alreadyUsed();
}

export async function addProof(userId, habitId, proof) {
  const habit = await findHabit(userId, habitId);
  const { today: localDate } = await getToday(userId);
  try {
    return await changeProofs(userId, habit, localDate, (session) =>
      GoalProof.create([{ ...proof, userId, habitId: habit._id, localDate }], {
        session,
      }),
    );
  } catch (error) {
    if (error.code === 11000) throw alreadyUsed();
    throw error;
  }
}

export async function removeProof(userId, habitId, proofId) {
  const habit = await findHabit(userId, habitId);
  const filter = { _id: proofId, userId, habitId: habit._id };
  const proof = mongoose.isObjectIdOrHexString(proofId) && (await GoalProof.findOne(filter));
  if (!proof) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Proof not found.');
  await changeProofs(userId, habit, proof.localDate, (session) =>
    GoalProof.deleteOne(filter, { session }),
  );
}

function isScheduled(habit, localDate, timezone) {
  const archivedOn = habit.archivedAt && toLocalDate(habit.archivedAt, timezone);
  return (
    localDate >= habit.startDate &&
    (!archivedOn || localDate < archivedOn) &&
    habit.schedule.daysOfWeek.includes(isoWeekday(localDate))
  );
}

// What was done on the last days at the gym, each exercise once, the latest first.
async function readRecentExercises(userId, habits) {
  const gyms = habits.filter(({ kind }) => kind === 'gym').map(({ _id }) => _id);
  if (gyms.length === 0) return [];
  const days = await HabitRecord.find({
    userId,
    habitId: { $in: gyms },
    'exercises.0': { $exists: true },
  })
    .sort({ localDate: -1 })
    .limit(GYM_DAYS_READ);
  const latest = new Map();
  for (const { name, unit } of days.flatMap((day) => toRecord(day).exercises)) {
    const key = name.toLowerCase();
    if (!latest.has(key)) latest.set(key, { name, unit });
  }
  return [...latest.values()].slice(0, MAX_RECENT);
}

// Every day at the gym with what was done there, the latest first. Also of archived goals.
export async function listGymDays(userId, skip) {
  const habitId = { $in: await Habit.find({ userId, kind: 'gym' }).distinct('_id') };
  const filter = { userId, habitId, 'exercises.0': { $exists: true } };
  const [total, records] = await Promise.all([
    HabitRecord.countDocuments(filter),
    HabitRecord.find(filter).sort({ localDate: -1, _id: -1 }).skip(skip).limit(GYM_PAGE),
  ]);
  const next = skip + records.length;
  return {
    total,
    days: records.map((record) => ({
      id: record.id,
      localDate: record.localDate,
      exercises: toRecord(record).exercises,
    })),
    nextSkip: next < total ? next : null,
  };
}

// Getting up comes first in a day, and where to train before the training at home.
const ORDER = ['wake', 'gym'];
const orderOf = ({ kind }) => (ORDER.indexOf(kind) + ORDER.length + 1) % (ORDER.length + 1);

// Habits scheduled that day, plus any others the user recorded anyway.
export async function getHabitsForDate(userId, localDate, timezone) {
  const habits = await Habit.find({ userId }).sort({ createdAt: 1, _id: 1 });
  const idsOf = (matches) => habits.filter(matches).map(({ _id }) => _id);
  const monday = addDays(localDate, 1 - isoWeekday(localDate));
  const [records, proofs, week, sums, completedBefore, recent] = await Promise.all([
    HabitRecord.find({ userId, localDate }),
    GoalProof.find({ userId, localDate }).sort({ _id: 1 }),
    HabitRecord.find(
      {
        userId,
        habitId: { $in: idsOf(({ schedule }) => schedule.timesPerWeek) },
        localDate: { $gte: monday, $lte: addDays(monday, 6) },
        status: DONE,
      },
      'habitId localDate',
    ).lean(),
    HabitRecord.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
          habitId: { $in: idsOf(({ kind }) => kind === 'amount') },
          localDate: { $lte: localDate },
        },
      },
      { $group: { _id: '$habitId', sum: { $sum: '$value' } } },
    ]),
    readGrowth(userId, habits, localDate),
    readRecentExercises(userId, habits),
  ]);
  const recordOf = new Map(records.map((record) => [record.habitId.toString(), record]));
  const sumOf = new Map(sums.map(({ _id, sum }) => [_id.toString(), sum]));

  const day = habits.map((habit) => {
    const { id, pillar, title, kind, exercise, target, grows, schedule } = toHabit(habit);
    const record = recordOf.get(id);
    const doneThisWeek = week.filter(({ habitId }) => habitId.equals(habit._id));
    const doneOtherDays = doneThisWeek.filter((row) => row.localDate !== localDate).length;
    const { timesPerWeek } = schedule;
    const scheduled =
      isScheduled(habit, localDate, timezone) && (!timesPerWeek || doneOtherDays < timesPerWeek);
    return {
      id,
      pillar,
      title,
      kind,
      target: {
        value: targetFor(habit, completedBefore(habit)),
        unit: target.unit,
      },
      grows,
      scheduled,
      record: record ? toRecord(record) : null,
      ...(exercise && { exercise }),
      ...(timesPerWeek && {
        week: { done: doneThisWeek.length, of: timesPerWeek },
      }),
      ...(kind === 'gym' && { recent }),
      ...(kind === 'amount' && { total: sumOf.get(id) ?? 0 }),
      ...(kind === 'proof' && {
        proofs: proofs
          .filter(({ habitId }) => habitId.equals(habit._id))
          .map(({ id: proofId, url, problem, comment }) => ({
            id: proofId,
            url,
            problem,
            comment,
          })),
      }),
      ...(kind === 'sessions' && {
        sessions: SESSIONS.map((part, index) => ({
          ...part,
          checked: record?.sessions?.includes(index) ?? false,
          open: hasStarted(localDate, part, timezone),
        })),
      }),
    };
  });
  // A day at the gym needs no training at home. Nor does one that is not decided yet.
  const gym = day.find(({ kind, scheduled }) => kind === 'gym' && scheduled);
  const notDue = gym && (gym.record?.status === AT_HOME ? 'gym' : 'camera');
  return day
    .map((goal) => (goal.kind === notDue ? { ...goal, scheduled: false } : goal))
    .filter(({ scheduled, record }) => scheduled || record)
    .sort((a, b) => orderOf(a) - orderOf(b));
}

function shareDone({ kind }, { status, value, target }) {
  if (status === 'completed') return 1;
  if (status !== 'partial') return 0;
  if (kind === 'wake') return target / value;
  return value > 0 && target > 0 ? Math.min(1, value / target) : 0.5;
}

// One row per habit and day on which it was scheduled or recorded. status is null when unknown.
export async function listHabitDays(userId, from, to, timezone) {
  const [habits, records] = await Promise.all([
    Habit.find({ userId }).sort({ createdAt: 1, _id: 1 }),
    HabitRecord.find({ userId, localDate: { $gte: from, $lte: to } }).lean(),
  ]);
  const recordOf = new Map(records.map((row) => [`${row.habitId}:${row.localDate}`, row]));
  const days = listDays(from, to);
  const isDue = (habit, day) => !habit.schedule.timesPerWeek && isScheduled(habit, day, timezone);
  const gyms = habits.filter(({ kind }) => kind === 'gym');
  return habits.flatMap((habit) =>
    days
      .map((localDate) => {
        const record = recordOf.get(`${habit.id}:${localDate}`);
        // With "three times a week" no single day is due.
        // As in getHabitsForDate: the gym and the training at home stand in for each other.
        const gym = habit.kind === 'camera' && gyms.find((other) => isDue(other, localDate));
        const isAtHome = !gym || recordOf.get(`${gym.id}:${localDate}`)?.status === AT_HOME;
        const due = isDue(habit, localDate) && isAtHome;
        return {
          habitId: habit.id,
          pillar: habit.pillar,
          localDate,
          scheduled: due || Boolean(record),
          status: record?.status ?? null,
          share: record ? shareDone(habit, record) : null,
          value: record?.value ?? null,
          target: record?.target ?? null,
        };
      })
      .filter((row) => row.scheduled && row.status !== AT_HOME),
  );
}

// For achievements: totals over the whole history.
export async function getHabitTotals(userId) {
  const owner = { userId: new mongoose.Types.ObjectId(userId) };
  const sumByHabit = (match) => [
    { $match: owner },
    {
      $lookup: {
        from: 'habits',
        localField: 'habitId',
        foreignField: '_id',
        as: 'habit',
      },
    },
    { $set: { habit: { $first: '$habit' } } },
    { $match: match },
    {
      $group: {
        _id: '$habitId',
        sum: { $sum: '$value' },
        target: { $first: '$habit.target.value' },
      },
    },
  ];
  const [completed, days, balanced, amounts, reps, problems] = await Promise.all([
    HabitRecord.countDocuments({ userId, status: 'completed' }),
    HabitRecord.distinct('localDate', { userId, status: DONE }),
    HabitRecord.aggregate([
      { $match: { ...owner, status: DONE } },
      {
        $lookup: {
          from: 'habits',
          localField: 'habitId',
          foreignField: '_id',
          as: 'habit',
        },
      },
      {
        $group: {
          _id: '$localDate',
          pillars: { $addToSet: { $first: '$habit.pillar' } },
        },
      },
      { $match: { [`pillars.${PILLARS.length - 1}`]: { $exists: true } } },
      { $count: 'days' },
    ]),
    HabitRecord.aggregate(sumByHabit({ 'habit.kind': 'amount' })),
    HabitRecord.aggregate(sumByHabit({ 'habit.kind': 'camera' })),
    GoalProof.countDocuments({ userId }),
  ]);
  return {
    completed,
    activeDays: days.length,
    balancedDays: balanced[0]?.days ?? 0,
    amountsReached: amounts.filter(({ sum, target }) => sum >= target).length,
    reps: reps.reduce((total, { sum }) => total + sum, 0),
    problems,
  };
}
