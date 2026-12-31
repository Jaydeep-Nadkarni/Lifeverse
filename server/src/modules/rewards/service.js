import mongoose from 'mongoose';
import { RewardEntry, Wallet } from './model.js';
import { describeLevel } from './rules.js';

async function sumForSource(source, session) {
  const [total] = await RewardEntry.aggregate([
    { $match: source },
    { $group: { _id: null, coins: { $sum: '$coins' }, xp: { $sum: '$xp' } } },
  ]).session(session);
  return total ?? { coins: 0, xp: 0 };
}

/**
 * Runs a change and its reward in one transaction: both are saved, or neither is.
 * `work` receives the session for its own writes, and `setReward`, which it calls at most once.
 *
 * `setReward` states what a source should be worth in total and records only the difference,
 * so repeating a request earns nothing extra and undoing one takes the reward back.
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
        async setReward({ sourceType, sourceId, title, coins, xp }) {
          const source = { userId: owner, sourceType, sourceId };
          const current = await sumForSource(source, session);
          const change = { coins: coins - current.coins, xp: xp - current.xp };
          if (change.coins === 0 && change.xp === 0) return;
          await RewardEntry.create([{ ...source, ...change, title, sequence }], { session });
          await Wallet.updateOne({ userId }, { $inc: change }, { session });
        },
      });
    });
  } finally {
    await session.endSession();
  }
}

export async function getRewards(userId) {
  const { coins, xp } = (await Wallet.findOne({ userId }).lean()) ?? { coins: 0, xp: 0 };
  return { coins, xp, ...describeLevel(xp) };
}

export async function listRewardHistory(userId, { cursor, limit }) {
  const found = await RewardEntry.find({ userId, ...(cursor && { sequence: { $lt: cursor } }) })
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
