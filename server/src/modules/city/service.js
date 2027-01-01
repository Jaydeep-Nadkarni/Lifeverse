import { ERROR_CODES, PILLARS } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { getPillarXp, getRewards, withRewards } from '../rewards/service.js';
import { Decoration } from './model.js';
import { DECORATIONS, MAX_DECORATIONS, describeDistrict } from './rules.js';

export async function getCity(userId) {
  const [xp, { coins }, decorations] = await Promise.all([
    getPillarXp(userId),
    getRewards(userId),
    Decoration.find({ userId }).sort({ _id: 1 }),
  ]);
  return {
    coins,
    // XP that belongs to no pillar goes to the square in the middle.
    square: describeDistrict(xp.none),
    districts: PILLARS.map((district) => ({
      district,
      ...describeDistrict(xp[district]),
      decorations: decorations
        .filter((item) => item.district === district)
        .map(({ id, type }) => ({ id, type })),
    })),
    shop: DECORATIONS,
    maxDecorations: MAX_DECORATIONS,
  };
}

// Repeating a request with the same clientId buys nothing more.
export async function buyDecoration(userId, { clientId, district, type }) {
  const { name, price } = DECORATIONS.find((item) => item.type === type);
  await withRewards(userId, async ({ session, requireCoins, setReward }) => {
    if (await Decoration.exists({ userId, clientId }).session(session)) return;
    const placed = await Decoration.countDocuments({
      userId,
      district,
    }).session(session);
    if (placed >= MAX_DECORATIONS) {
      throw new AppError(
        409,
        ERROR_CODES.CONFLICT,
        'This district has no room for more decorations.',
      );
    }
    await requireCoins(price);
    const [item] = await Decoration.create([{ userId, clientId, district, type }], { session });
    const source = {
      sourceType: 'city',
      sourceId: item.id,
      title: name,
      pillar: district,
    };
    await setReward({ ...source, coins: -price, xp: 0 });
  });
  return getCity(userId);
}

// For achievements.
export async function getHighestDistrictLevel(userId) {
  const xp = await getPillarXp(userId);
  return Math.max(...PILLARS.map((pillar) => describeDistrict(xp[pillar]).level));
}
