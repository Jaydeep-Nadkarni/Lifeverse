import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { addDays, listDays } from '../../shared/local-date.js';
import { getHeight, getToday } from '../users/service.js';
import { Weight } from './model.js';

// A day without an entry has the weight of the last one before it. `measured` tells them apart.
// Days before the first entry are unknown and left out. The Coach is never given a weight, only the BMI below.
export async function readWeights(userId, from, to) {
  const [before, entries] = await Promise.all([
    Weight.findOne({ userId, localDate: { $lt: from } }).sort({ localDate: -1 }),
    Weight.find({ userId, localDate: { $gte: from, $lte: to } }).lean(),
  ]);
  const measured = new Map(entries.map(({ localDate, kg }) => [localDate, kg]));
  let last = before?.kg ?? null;
  return listDays(from, to)
    .map((localDate) => {
      last = measured.get(localDate) ?? last;
      return { localDate, kg: last, measured: measured.has(localDate) };
    })
    .filter(({ kg }) => kg !== null);
}

export async function getWeight(userId, days) {
  const { today } = await getToday(userId);
  const from = addDays(today, 1 - days);
  const [list, latest] = await Promise.all([
    readWeights(userId, from, today),
    Weight.findOne({ userId, localDate: { $lte: today } }).sort({ localDate: -1 }),
  ]);
  return {
    from,
    today,
    current: latest && { kg: latest.kg, localDate: latest.localDate },
    days: list,
  };
}

export async function saveWeight(userId, localDate, kg) {
  const { today } = await getToday(userId);
  if (localDate > today) {
    throw new AppError(400, ERROR_CODES.VALIDATION_FAILED, 'You cannot record a future day.', [
      { path: 'localDate', message: 'Must not be in the future.' },
    ]);
  }
  await Weight.updateOne(
    { userId, localDate },
    { $set: { kg } },
    { upsert: true, runValidators: true },
  );
  return { localDate, kg };
}

// From the last weight and the height in the profile. Null if one is missing, or cannot be right.
export async function readBmi(userId) {
  const { today } = await getToday(userId);
  const [heightCm, latest] = await Promise.all([
    getHeight(userId),
    Weight.findOne({ userId, localDate: { $lte: today } }).sort({ localDate: -1 }),
  ]);
  if (!heightCm || !latest) return null;
  const bmi = Math.round((10 * latest.kg) / (heightCm / 100) ** 2) / 10;
  return bmi >= 10 && bmi <= 80 ? bmi : null;
}

export const removeWeight = (userId, localDate) => Weight.deleteOne({ userId, localDate });
