import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { addDays } from '../../shared/local-date.js';
import { getToday } from '../users/service.js';
import { JournalEntry } from './model.js';

// How a day felt, with a few words about it. It is private: it pays nothing, counts towards no
// score, and is never given to the Coach.
const toEntry = ({ localDate, mood, note }) => ({ localDate, mood, note });

export async function getEntry(userId, localDate) {
  const entry = await JournalEntry.findOne({ userId, localDate });
  return entry && toEntry(entry);
}

// The entries of the last days, today included. Days without one are left out.
export async function listEntries(userId, days) {
  const { today } = await getToday(userId);
  const from = addDays(today, 1 - days);
  const entries = await JournalEntry.find({
    userId,
    localDate: { $gte: from, $lte: today },
  }).sort({ localDate: 1 });
  return { from, to: today, entries: entries.map(toEntry) };
}

export async function saveEntry(userId, localDate, { mood, note }) {
  const { today } = await getToday(userId);
  if (localDate > today) {
    throw new AppError(400, ERROR_CODES.VALIDATION_FAILED, 'You cannot record a future day.', [
      { path: 'localDate', message: 'Must not be in the future.' },
    ]);
  }
  const entry = await JournalEntry.findOneAndUpdate(
    { userId, localDate },
    { $set: { mood, note } },
    { upsert: true, returnDocument: 'after', runValidators: true },
  );
  return toEntry(entry);
}

export async function clearEntry(userId, localDate) {
  await JournalEntry.deleteOne({ userId, localDate });
}
