import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { addDays } from '../../shared/local-date.js';
import { getRewards, withRewards } from '../rewards/service.js';
import { getToday } from '../users/service.js';
import { ReelsPurchase } from './model.js';
import { MOST_AT_ONCE, PACKS, PRICES, priceOf } from './rules.js';

// Everything bought for a day. The phone asks again each time, so a lost reply loses nothing.
export async function getReelsShop(userId, localDate) {
  const [purchases, { coins }] = await Promise.all([
    ReelsPurchase.find({ userId, localDate }, 'reels').lean(),
    getRewards(userId),
  ]);
  const bought = purchases.reduce((sum, { reels }) => sum + reels, 0);
  return { localDate, bought, coins, packs: PACKS, prices: PRICES, mostAtOnce: MOST_AT_ONCE };
}

/**
 * Buys extra videos for the phone's current day. Repeating a request with the same clientId buys
 * nothing more.
 */
export async function buyReels(userId, { clientId, localDate, reels }) {
  // The day is the phone's, because the phone counts. Its timezone may differ from the profile's.
  const { today } = await getToday(userId);
  if (localDate < addDays(today, -1) || localDate > addDays(today, 1)) {
    throw new AppError(409, ERROR_CODES.CONFLICT, 'Check the date on your phone.');
  }
  const price = priceOf(reels);
  await withRewards(userId, async ({ session, requireCoins, setReward }) => {
    if (await ReelsPurchase.exists({ userId, clientId }).session(session)) return;
    await requireCoins(price);
    const [purchase] = await ReelsPurchase.create([{ userId, clientId, localDate, reels }], {
      session,
    });
    await setReward({
      sourceType: 'reels',
      sourceId: purchase.id,
      title: `${reels} more Reels`,
      coins: -price,
      xp: 0,
    });
  });
  return getReelsShop(userId, localDate);
}
