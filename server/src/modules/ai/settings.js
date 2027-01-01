import { CoachSettings } from './model.js';

export async function readSettings(userId) {
  const found = await CoachSettings.findOne({ userId }).lean();
  const { enabled = false, autoGoals = true, autoTasks = true, tone = 'gentle' } = found ?? {};
  return { enabled, autoGoals, autoTasks, tone };
}

export async function updateSettings(userId, changes) {
  await CoachSettings.updateOne({ userId }, { $set: changes }, { upsert: true });
  return readSettings(userId);
}
