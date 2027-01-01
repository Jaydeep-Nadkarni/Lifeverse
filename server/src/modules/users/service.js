import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { toLocalDate } from '../../shared/local-date.js';
import { User } from './model.js';

const MAX_NAME_LENGTH = 80;

function toProfile(user) {
  return {
    id: user.id,
    displayName: user.displayName,
    timezone: user.timezone,
    createdAt: user.createdAt.toISOString(),
  };
}

function requireUser(user) {
  if (!user) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Profile not found.');
  return toProfile(user);
}

// Name and timezone are only starting values: later sign-ins never overwrite the user's edits.
export async function findOrCreateGoogleUser({ googleSub, name, timezone = 'UTC' }) {
  const displayName = name?.trim().slice(0, MAX_NAME_LENGTH).trim() || 'New user';
  const user = await User.findOneAndUpdate(
    { googleSub },
    { $setOnInsert: { displayName, timezone } },
    { upsert: true, returnDocument: 'after', runValidators: true },
  );
  return toProfile(user);
}

// True for the one caller that may add the first goals.
export async function claimStarterGoals(userId, session) {
  const filter = { _id: userId, starterGoalsAt: null };
  const { modifiedCount } = await User.updateOne(
    filter,
    { starterGoalsAt: new Date() },
    { session },
  );
  return modifiedCount === 1;
}

export async function hasStarterGoals(userId) {
  return !(await User.exists({ _id: userId, starterGoalsAt: null }));
}

export async function getProfile(userId) {
  return requireUser(await User.findById(userId));
}

export async function updateProfile(userId, changes) {
  const options = { returnDocument: 'after', runValidators: true };
  return requireUser(await User.findByIdAndUpdate(userId, { $set: changes }, options));
}

// The user's current calendar day, which decides what counts as today or the future.
export async function getToday(userId) {
  const { timezone } = await getProfile(userId);
  return { today: toLocalDate(new Date(), timezone), timezone };
}
