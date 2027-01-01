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
    motto: user.motto,
    avatar: user.avatar,
    accent: user.accent,
    photo: user.photo,
    heightCm: user.heightCm,
    weightUnit: user.weightUnit,
    hiddenCards: [...user.hiddenCards],
    createdAt: user.createdAt.toISOString(),
  };
}

function requireUser(user) {
  if (!user) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Profile not found.');
  return user;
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

const withoutStarter = (userId, version) => ({
  _id: userId,
  starterVersion: { $not: { $gte: version } },
});

// Returns the version the user had before (0 for none), and null if someone else was first.
export async function claimStarterGoals(userId, version, session) {
  const before = await User.findOneAndUpdate(
    withoutStarter(userId, version),
    { starterGoalsAt: new Date(), starterVersion: version },
    { session, returnDocument: 'before' },
  );
  return before && (before.starterVersion ?? (before.starterGoalsAt ? 1 : 0));
}

export async function hasStarterGoals(userId, version) {
  return !(await User.exists(withoutStarter(userId, version)));
}

export async function getProfile(userId) {
  return toProfile(requireUser(await User.findById(userId)));
}

export async function updateProfile(userId, changes) {
  const options = { returnDocument: 'after', runValidators: true };
  const user = await User.findByIdAndUpdate(userId, { $set: changes }, options);
  return toProfile(requireUser(user));
}

export async function getHeight(userId) {
  return requireUser(await User.findById(userId, 'heightCm')).heightCm ?? null;
}

// The user's current calendar day, which decides what counts as today or the future.
export async function getToday(userId) {
  const { timezone } = requireUser(await User.findById(userId, 'timezone'));
  return { today: toLocalDate(new Date(), timezone), timezone };
}
