import { randomInt } from 'node:crypto';
import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { withRewards } from '../rewards/service.js';
import { User } from '../users/model.js';

export const INVITE_COINS = 100;
export const CODE_LENGTH = 8;
// Without the signs that look alike: 0 and O, 1, I and L.
const SIGNS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const DUPLICATE_KEY = 11000;

const createCode = () =>
  Array.from({ length: CODE_LENGTH }, () => SIGNS[randomInt(SIGNS.length)]).join('');

// Everyone gets a code when they first ask for it, and keeps it.
async function findCode(userId) {
  for (;;) {
    const { inviteCode } = await User.findById(userId, 'inviteCode');
    if (inviteCode) return inviteCode;
    try {
      await User.updateOne({ _id: userId, inviteCode: null }, { inviteCode: createCode() });
    } catch (error) {
      if (error.code !== DUPLICATE_KEY) throw error; // Someone else has it, so try another one.
    }
  }
}

export async function getInvite(userId) {
  const [code, user, friends] = await Promise.all([
    findCode(userId),
    User.findById(userId, 'invitedBy'),
    User.countDocuments({ invitedBy: userId }),
  ]);
  return { code, friends, coins: INVITE_COINS, hasRedeemed: user.invitedBy !== null };
}

// Pays the friend who was invited, once for each account.
export async function redeemInvite(userId, code) {
  await withRewards(userId, async ({ session, setReward }) => {
    const user = await User.findById(userId, 'invitedBy').session(session);
    if (user.invitedBy) {
      throw new AppError(409, ERROR_CODES.CONFLICT, 'You have already used a code.');
    }
    const friend = await User.findOne({ inviteCode: code }, '_id').session(session);
    if (!friend) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'There is no such code. Check the spelling.');
    }
    if (friend.id === userId) {
      throw new AppError(409, ERROR_CODES.CONFLICT, 'This is your own code. Send it to a friend.');
    }
    await User.updateOne({ _id: userId }, { invitedBy: friend._id }, { session });
    await setReward({
      sourceType: 'invite',
      sourceId: 'redeemed',
      title: 'Invited by a friend',
      coins: INVITE_COINS,
      xp: 0,
    });
  });
  return getInvite(userId);
}
