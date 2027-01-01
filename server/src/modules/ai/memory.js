import { ERROR_CODES } from '../../constants.js';
import { AppError } from '../../http/errors.js';
import { CoachMemory } from './model.js';

const MAX_MEMORIES = 20;

const toMemory = ({ id, text }) => ({ id, text });

export const listMemories = async (userId) =>
  (await CoachMemory.find({ userId }).sort({ _id: 1 })).map(toMemory);

// Throws when there is no room, or when it is already known.
export async function requireNewMemory(userId, text) {
  const known = await listMemories(userId);
  const refuse = (message) => new AppError(409, ERROR_CODES.CONFLICT, message);
  if (known.some((memory) => memory.text.toLowerCase() === text.toLowerCase())) {
    throw refuse('The Coach already knows this.');
  }
  if (known.length >= MAX_MEMORIES) {
    throw refuse(`The Coach can remember ${MAX_MEMORIES} things. Remove one first.`);
  }
}

export async function addMemory(userId, text) {
  await requireNewMemory(userId, text);
  return toMemory(await CoachMemory.create({ userId, text }));
}

export async function removeMemory(userId, memoryId) {
  const filter = { _id: memoryId, userId };
  const isKnown = /^[0-9a-f]{24}$/.test(memoryId) && (await CoachMemory.findOneAndDelete(filter));
  if (!isKnown) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Memory not found.');
}
