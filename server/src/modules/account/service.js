import mongoose from 'mongoose';
import { getProfile } from '../users/service.js';

// The one place that reaches into every collection: a new one with a `userId` is covered by itself.
const ownedModels = () =>
  Object.values(mongoose.models).filter((model) => model.schema.path('userId'));

const NOT_EXPORTED = new Set(['Session']); // Sign-in secrets, not the user's content.

export async function exportAccount(userId) {
  const models = ownedModels().filter(({ modelName }) => !NOT_EXPORTED.has(modelName));
  const collections = await Promise.all(
    models.map(async (model) => [
      model.collection.name,
      await model.find({ userId }, { userId: 0, __v: 0 }).sort({ _id: 1 }).lean(),
    ]),
  );
  return {
    exportedAt: new Date().toISOString(),
    profile: await getProfile(userId),
    ...Object.fromEntries(collections),
  };
}

export async function deleteAccount(userId) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      for (const model of ownedModels()) await model.deleteMany({ userId }, { session });
      await mongoose.models.User.deleteOne({ _id: userId }, { session });
    });
  } finally {
    await session.endSession();
  }
}
