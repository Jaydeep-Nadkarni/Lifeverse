import mongoose from 'mongoose';
import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { addDays, listDays, toLocalDate } from '../../shared/local-date.js';
import { FOCUS_REWARD_LIMIT_MINUTES, focusReward } from '../rewards/rules.js';
import { withRewards } from '../rewards/service.js';
import { getToday } from '../users/service.js';
import { describeLandmarks } from './city.js';
import { FocusSession } from './model.js';

const MINUTE_MS = 60_000;
const DUPLICATE_KEY = 11000;
const RECENT_LIMIT = 10;
const MAX_BUILDINGS = 1000;

function toSession(session) {
  return {
    id: session.id,
    pillar: session.pillar,
    label: session.label,
    plannedMinutes: session.plannedMinutes,
    status: session.status,
    startedAt: session.startedAt.toISOString(),
    finishedAt: session.finishedAt?.toISOString() ?? null,
    // Lets a device with a wrong clock still count down correctly.
    remainingMs:
      session.status === 'active' ? Math.max(0, session.endsAt.getTime() - Date.now()) : 0,
    minutes: session.minutes,
    coins: session.coins,
    xp: session.xp,
  };
}

async function minutesOn(userId, localDate, session = null) {
  const finished = await FocusSession.find({ userId, localDate }, 'minutes').session(session);
  return finished.reduce((total, { minutes }) => total + minutes, 0);
}

// Closes a running session. Time comes only from the server's clock, and never exceeds the plan.
// Finishing one that is already closed changes nothing.
async function finish(userId, sessionId) {
  const { timezone } = await getToday(userId);
  return withRewards(userId, async ({ session, setReward }) => {
    const focus = await FocusSession.findOne({
      _id: sessionId,
      userId,
    }).session(session);
    if (!focus) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Focus session not found.');
    if (focus.status !== 'active') return focus;

    const now = new Date();
    const completed = now >= focus.endsAt;
    const finishedAt = completed ? focus.endsAt : now;
    const localDate = toLocalDate(finishedAt, timezone);
    const minutes = Math.max(0, Math.floor((finishedAt - focus.startedAt) / MINUTE_MS));
    const earlierThatDay = await minutesOn(userId, localDate, session);
    const reward = focusReward({ minutes, earlierThatDay, completed });

    focus.set({
      status: completed ? 'completed' : 'ended',
      finishedAt,
      localDate,
      minutes,
      ...reward,
    });
    await focus.save({ session });
    await setReward({
      sourceType: 'focus',
      sourceId: focus.id,
      title: `${minutes} minutes of focus`,
      pillar: focus.pillar,
      ...reward,
    });
    return focus;
  });
}

// Sessions of at least a minute, which are the ones that stand in the city.
const builtBy = (userId) => ({ userId, status: { $ne: 'active' }, minutes: { $gte: 1 } });

// A session whose time ran out while nobody was looking is closed the next time it is read.
async function findActive(userId) {
  const active = await FocusSession.findOne({ userId, status: 'active' });
  if (!active || active.endsAt > new Date()) return active;
  await finish(userId, active.id);
  return null;
}

export async function getFocus(userId) {
  const active = await findActive(userId);
  const { today } = await getToday(userId);
  const [minutesToday, buildings, recent] = await Promise.all([
    minutesOn(userId, today),
    FocusSession.countDocuments(builtBy(userId)),
    FocusSession.find({ userId, status: { $ne: 'active' } })
      .sort({ finishedAt: -1 })
      .limit(RECENT_LIMIT),
  ]);
  return {
    active: active && toSession(active),
    minutesToday,
    buildings,
    rewardLimitMinutes: FOCUS_REWARD_LIMIT_MINUTES,
    recent: recent.map(toSession),
  };
}

export async function startFocus(userId, { pillar, label, plannedMinutes }) {
  await findActive(userId);
  const startedAt = new Date();
  try {
    const session = await FocusSession.create({
      userId,
      pillar,
      label,
      plannedMinutes,
      startedAt,
      endsAt: new Date(startedAt.getTime() + plannedMinutes * MINUTE_MS),
      status: 'active',
    });
    return toSession(session);
  } catch (error) {
    if (error.code !== DUPLICATE_KEY) throw error;
    throw new AppError(409, ERROR_CODES.CONFLICT, 'A focus session is already running.');
  }
}

export async function finishFocus(userId, sessionId) {
  if (!mongoose.isObjectIdOrHexString(sessionId)) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Focus session not found.');
  }
  return toSession(await finish(userId, sessionId));
}

// Minutes and sessions on each of the last days, today included.
export async function getFocusHistory(userId, days) {
  await findActive(userId);
  const { today } = await getToday(userId);
  const from = addDays(today, 1 - days);
  const groups = await FocusSession.aggregate([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        status: { $ne: 'active' },
        localDate: { $gte: from, $lte: today },
        minutes: { $gte: 1 },
      },
    },
    {
      $group: {
        _id: '$localDate',
        minutes: { $sum: '$minutes' },
        sessions: { $sum: 1 },
      },
    },
  ]);
  const found = new Map(groups.map(({ _id, minutes, sessions }) => [_id, { minutes, sessions }]));
  return listDays(from, today).map((localDate) => ({
    localDate,
    ...(found.get(localDate) ?? { minutes: 0, sessions: 0 }),
  }));
}

// The time of one day and of the whole history, for the day's overview.
export async function getFocusOn(userId, localDate) {
  await findActive(userId);
  const [minutes, totals] = await Promise.all([
    minutesOn(userId, localDate),
    getFocusTotals(userId),
  ]);
  return { minutes, totalMinutes: totals.minutes };
}

// All focused time added up: today, the last 7 and 30 days, ever, and for each label.
export async function getFocusStats(userId) {
  await findActive(userId);
  const { today } = await getToday(userId);
  const groups = await FocusSession.aggregate([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        status: { $ne: 'active' },
        minutes: { $gte: 1 },
      },
    },
    {
      $group: {
        _id: { localDate: '$localDate', label: { $ifNull: ['$label', null] } },
        minutes: { $sum: '$minutes' },
        sessions: { $sum: 1 },
      },
    },
  ]);

  const days = new Map();
  const labels = new Map();
  let sessions = 0;
  for (const { _id, ...group } of groups) {
    days.set(_id.localDate, (days.get(_id.localDate) ?? 0) + group.minutes);
    labels.set(_id.label, (labels.get(_id.label) ?? 0) + group.minutes);
    sessions += group.sessions;
  }
  const since = (from) =>
    [...days].reduce((sum, [day, minutes]) => (day >= from ? sum + minutes : sum), 0);
  return {
    today: since(today),
    last7Days: since(addDays(today, -6)),
    last30Days: since(addDays(today, -29)),
    total: since(''),
    sessions,
    days: days.size,
    // A session without a label counts under null.
    labels: [...labels]
      .map(([label, minutes]) => ({ label, minutes }))
      .sort((a, b) => b.minutes - a.minutes),
  };
}

// The oldest sessions stand in the middle of the city, so a building never moves.
export async function getFocusCity(userId) {
  await findActive(userId);
  const [totals, sessions] = await Promise.all([
    getFocusTotals(userId),
    FocusSession.find(builtBy(userId), { minutes: 1 })
      .sort({ finishedAt: 1, _id: 1 })
      .limit(MAX_BUILDINGS)
      .lean(),
  ]);
  return {
    totalMinutes: totals.minutes,
    buildings: sessions.map(({ _id, minutes }) => ({ id: String(_id), minutes })),
    landmarks: describeLandmarks(totals.minutes),
  };
}

// For achievements: totals over the whole history.
export async function getFocusTotals(userId) {
  const [totals] = await FocusSession.aggregate([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        status: { $ne: 'active' },
      },
    },
    {
      $group: {
        _id: null,
        minutes: { $sum: '$minutes' },
        fullSessions: {
          $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
        },
      },
    },
  ]);
  return {
    minutes: totals?.minutes ?? 0,
    fullSessions: totals?.fullSessions ?? 0,
  };
}

// Focused minutes from one day to another, both included.
export async function getFocusMinutes(userId, from, to) {
  const [total] = await FocusSession.aggregate([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        localDate: { $gte: from, $lte: to },
      },
    },
    { $group: { _id: null, minutes: { $sum: '$minutes' } } },
  ]);
  return total?.minutes ?? 0;
}
