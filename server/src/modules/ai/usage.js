import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { CoachUsage } from './model.js';

const DUPLICATE_KEY = 11000;
export const DAILY_LIMITS = Object.freeze({
  message: 60,
  proof: 20,
  rating: 40,
  report: 10,
  questions: 5,
  workout: 5,
});

// Counts first and atomically, so that sending many at once cannot get past the limit.
export async function takeTurn(userId, localDate, kind) {
  const filter = { userId, localDate, kind, used: { $lt: DAILY_LIMITS[kind] } };
  try {
    await CoachUsage.updateOne(filter, { $inc: { used: 1 } }, { upsert: true });
  } catch (error) {
    if (error.code !== DUPLICATE_KEY) throw error;
    // Either the limit is reached, or another request created today's counter just now.
    const { modifiedCount } = await CoachUsage.updateOne(filter, {
      $inc: { used: 1 },
    });
    if (modifiedCount === 1) return;
    throw new AppError(
      429,
      ERROR_CODES.RATE_LIMITED,
      `That was the last ${kind} for today. Come back tomorrow.`,
    );
  }
}

export const giveTurnBack = (userId, localDate, kind) =>
  CoachUsage.updateOne({ userId, localDate, kind }, { $inc: { used: -1 } });

export async function turnsLeft(userId, localDate, kind) {
  const usage = await CoachUsage.findOne({ userId, localDate, kind }).lean();
  return Math.max(0, DAILY_LIMITS[kind] - (usage?.used ?? 0));
}
