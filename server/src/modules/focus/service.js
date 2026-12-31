import mongoose from 'mongoose';
import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { toLocalDate } from '../../shared/local-date.js';
import { FOCUS_REWARD_LIMIT_MINUTES, focusReward } from '../rewards/rules.js';
import { withRewards } from '../rewards/service.js';
import { getToday } from '../users/service.js';
import { FocusSession } from './model.js';

const MINUTE_MS = 60_000;
const DUPLICATE_KEY = 11000;
const RECENT_LIMIT = 10;

function toSession(session) {
  return {
    id: session.id,
    pillar: session.pillar,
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
    const focus = await FocusSession.findOne({ _id: sessionId, userId }).session(session);
    if (!focus) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Focus session not found.');
    if (focus.status !== 'active') return focus;

    const now = new Date();
    const completed = now >= focus.endsAt;
    const finishedAt = completed ? focus.endsAt : now;
    const localDate = toLocalDate(finishedAt, timezone);
    const minutes = Math.max(0, Math.floor((finishedAt - focus.startedAt) / MINUTE_MS));
    const reward = focusReward(minutes, await minutesOn(userId, localDate, session));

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
      ...reward,
    });
    return focus;
  });
}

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
  const [minutesToday, recent] = await Promise.all([
    minutesOn(userId, today),
    FocusSession.find({ userId, status: { $ne: 'active' } })
      .sort({ finishedAt: -1 })
      .limit(RECENT_LIMIT),
  ]);
  return {
    active: active && toSession(active),
    minutesToday,
    rewardLimitMinutes: FOCUS_REWARD_LIMIT_MINUTES,
    recent: recent.map(toSession),
  };
}

export async function startFocus(userId, { pillar, plannedMinutes }) {
  await findActive(userId);
  const startedAt = new Date();
  try {
    const session = await FocusSession.create({
      userId,
      pillar,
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
