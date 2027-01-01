import mongoose from 'mongoose';
import { ERROR_CODES, PILLARS } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { RewardEntry, Wallet } from './model.js';
import { describeLevel } from './rules.js';

async function sumForSource(source, session) {
  const [total] = await RewardEntry.aggregate([
    { $match: source },
    { $sort: { sequence: 1 } },
    {
      $group: {
        _id: null,
        coins: { $sum: '$coins' },
        xp: { $sum: '$xp' },
        pillar: { $last: '$pillar' },
      },
    },
  ]).session(session);
  return total ?? { coins: 0, xp: 0 };
}

/**
 * Runs a change and its reward in one transaction: both are saved, or neither is.
 * `work` receives the session for its own writes, and `setReward`, which it calls at most once.
 *
 * `setReward` states what a source should be worth in total and records only the difference,
 * so repeating a request earns nothing extra and undoing one takes the reward back.
 * A source stays with the pillar it was first rewarded for.
 */
export async function withRewards(userId, work) {
  await Wallet.updateOne({ userId }, { $setOnInsert: { userId } }, { upsert: true });
  const owner = new mongoose.Types.ObjectId(userId);
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      // Writing the wallet first makes simultaneous changes by one user wait for each other.
      const { sequence } = await Wallet.findOneAndUpdate(
        { userId },
        { $inc: { sequence: 1 } },
        { session, returnDocument: 'after' },
      );

      return work({
        session,
        async requireCoins(amount) {
          const { coins } = await Wallet.findOne({ userId }).session(session);
          if (coins >= amount) return;
          throw new AppError(
            409,
            ERROR_CODES.CONFLICT,
            `You need ${amount - coins} more coins for this.`,
          );
        },
        async setReward({ sourceType, sourceId, title, coins, xp, pillar = null }) {
          const source = { userId: owner, sourceType, sourceId };
          const current = await sumForSource(source, session);
          const change = { coins: coins - current.coins, xp: xp - current.xp };
          if (change.coins === 0 && change.xp === 0) return;
          const entry = { ...source, ...change, title, sequence };
          entry.pillar = current.pillar === undefined ? pillar : current.pillar;
          await RewardEntry.create([entry], { session });
          await Wallet.updateOne({ userId }, { $inc: change }, { session });
        },
      });
    });
  } finally {
    await session.endSession();
  }
}

export async function getRewards(userId) {
  const { coins, xp } = (await Wallet.findOne({ userId }).lean()) ?? {
    coins: 0,
    xp: 0,
  };
  return { coins, xp, ...describeLevel(xp) };
}

// XP earned in each pillar, and `none` for what belongs to no pillar. Never below zero.
export async function getPillarXp(userId) {
  const groups = await RewardEntry.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(userId) } },
    { $group: { _id: '$pillar', xp: { $sum: '$xp' } } },
  ]);
  const found = new Map(groups.map(({ _id, xp }) => [_id ?? 'none', Math.max(0, xp)]));
  return Object.fromEntries([...PILLARS, 'none'].map((pillar) => [pillar, found.get(pillar) ?? 0]));
}

export async function listRewardHistory(userId, { cursor, limit }) {
  const found = await RewardEntry.find({
    userId,
    ...(cursor && { sequence: { $lt: cursor } }),
  })
    .sort({ sequence: -1 })
    .limit(limit + 1);
  const page = found.slice(0, limit);
  return {
    entries: page.map((entry) => ({
      id: entry.id,
      coins: entry.coins,
      xp: entry.xp,
      sourceType: entry.sourceType,
      title: entry.title,
      createdAt: entry.createdAt.toISOString(),
    })),
    nextCursor: found.length > limit ? page.at(-1).sequence : null,
  };
}

/**
 * Points (XP) earned on each day, for the days that have any. What was taken back is gone from the
 * day it was earned on. A goal counts on the day it was recorded for.
 */
export async function getPointsByDay(userId, from, to, timezone) {
  const groups = await RewardEntry.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(userId), xp: { $ne: 0 } } },
    {
      $group: {
        _id: { type: '$sourceType', id: '$sourceId' },
        xp: { $sum: '$xp' },
        firstAt: { $min: '$createdAt' },
      },
    },
    {
      $group: {
        _id: {
          $cond: [
            { $eq: ['$_id.type', 'habit'] },
            { $arrayElemAt: [{ $split: ['$_id.id', ':'] }, 1] },
            { $dateToString: { date: '$firstAt', timezone, format: '%Y-%m-%d' } },
          ],
        },
        points: { $sum: '$xp' },
      },
    },
    { $match: { _id: { $gte: from, $lte: to }, points: { $gt: 0 } } },
    { $sort: { _id: 1 } },
  ]);
  return groups.map(({ _id, points }) => ({ localDate: _id, points }));
}
