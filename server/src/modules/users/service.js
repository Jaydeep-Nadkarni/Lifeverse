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
    birthDate: user.birthDate,
    gender: user.gender,
    welcomed: user.welcomedAt !== null,
    heightCm: user.heightCm,
    weightUnit: user.weightUnit,
    place: user.place?.toObject() ?? null,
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

export async function getProfile(userId) {
  return toProfile(requireUser(await User.findById(userId)));
}

export async function updateProfile(userId, { welcomed, ...changes }) {
  const options = { returnDocument: 'after', runValidators: true };
  const set = { ...changes, ...(welcomed && { welcomedAt: new Date() }) };
  const user = await User.findByIdAndUpdate(userId, { $set: set }, options);
  return toProfile(requireUser(user));
}

export async function getHeight(userId) {
  return requireUser(await User.findById(userId, 'heightCm')).heightCm ?? null;
}

export async function getPlace(userId) {
  return requireUser(await User.findById(userId, 'place')).place;
}

// The user's current calendar day, which decides what counts as today or the future.
export async function getToday(userId) {
  const { timezone } = requireUser(await User.findById(userId, 'timezone'));
  return { today: toLocalDate(new Date(), timezone), timezone };
}
