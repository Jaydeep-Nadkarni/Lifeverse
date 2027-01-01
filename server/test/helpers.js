import mongoose from 'mongoose';
import request from 'supertest';
import { inject, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { createLogger } from '../src/logger.js';
import { signInWithGoogle } from '../src/modules/auth/service.js';

export const EVERY_DAY = { daysOfWeek: [1, 2, 3, 4, 5, 6, 7] };

// An app on its own database with two signed-in users, for tests that go through the API.
export async function openTestApp(dbName, options) {
  await mongoose.connect(inject('mongoUri'), { dbName });
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  const app = createApp({
    logger: createLogger('silent'),
    isDatabaseReady: () => true,
    corsOrigins: [],
    ...options,
  });
  const asha = await signInWithGoogle({ googleSub: 'a', timezone: 'Asia/Kolkata' });
  const ben = await signInWithGoogle({ googleSub: 'b', timezone: 'UTC' });

  const as = (token) => (method, path, body) => {
    const pending = request(app)[method](`/api/v1${path}`);
    if (token) pending.set('Authorization', `Bearer ${token}`);
    return body === undefined ? pending : pending.send(body);
  };
  return { app, asha, ben, anyone: as(null), asAsha: as(asha.token), asBen: as(ben.token) };
}

export const data = async (pending) => (await pending).body.data;
export const passMinutes = (minutes) => vi.setSystemTime(Date.now() + minutes * 60_000);

// Everything except the two users and their sessions.
export const clearData = () =>
  Promise.all(
    Object.values(mongoose.models)
      .filter(({ modelName }) => !['User', 'Session'].includes(modelName))
      .map((model) => model.deleteMany()),
  );
