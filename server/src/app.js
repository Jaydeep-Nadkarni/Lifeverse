import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express, { Router } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { API_BASE_PATH, ERROR_CODES } from './constants.js';
import { AppError, errorHandler, notFoundHandler } from './http/errors.js';
import { createRateLimit } from './http/rate-limit.js';
import { createAccountRoutes } from './modules/account/routes.js';
import { createAchievementRoutes } from './modules/achievements/routes.js';
import { createCoachRoutes } from './modules/ai/routes.js';
import { createAuthRoutes } from './modules/auth/routes.js';
import { createCityRoutes } from './modules/city/routes.js';
import { createFocusRoutes } from './modules/focus/routes.js';
import { createHabitRoutes } from './modules/habits/routes.js';
import { createHealthRoutes } from './modules/health/routes.js';
import { createInviteRoutes } from './modules/invites/routes.js';
import { createJournalRoutes } from './modules/journal/routes.js';
import { createLifeRoutes } from './modules/life/routes.js';
import { createFitnessRoutes } from './modules/fitness/routes.js';
import { createReportRoutes } from './modules/reports/routes.js';
import { createReelsRoutes } from './modules/reels/routes.js';
import { createRewardRoutes } from './modules/rewards/routes.js';
import { createTaskRoutes } from './modules/tasks/routes.js';
import { createUserRoutes } from './modules/users/routes.js';
import { createWeather } from './modules/weather/open-meteo.js';
import { createWeatherRoutes } from './modules/weather/routes.js';
import { createWeightRoutes } from './modules/weight/routes.js';

export function createApp({
  logger,
  isDatabaseReady,
  corsOrigins,
  verifyGoogleCredential,
  coachModel,
  weather = createWeather(),
  trustProxyHops = 0,
}) {
  const app = express();
  app.set('trust proxy', trustProxyHops);

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const id = randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
    }),
  );
  app.use(helmet());
  app.use(cors({ origin: corsOrigins, exposedHeaders: ['X-Request-Id'] }));
  app.use(express.json({ limit: '100kb' }));

  app.use(API_BASE_PATH, createHealthRoutes({ isDatabaseReady }));

  // Everything below stores or returns personal data.
  const api = Router();
  api.use(createRateLimit({ windowMs: 60 * 1000, limit: 300 }));
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!isDatabaseReady()) {
      throw new AppError(503, ERROR_CODES.SERVICE_UNAVAILABLE, 'The service is unavailable.');
    }
    next();
  });
  api.use(createAuthRoutes({ verifyGoogleCredential }));
  api.use(createUserRoutes());
  api.use(createHabitRoutes());
  api.use(createTaskRoutes());
  api.use(createLifeRoutes());
  api.use(createFocusRoutes());
  api.use(createJournalRoutes());
  api.use(createRewardRoutes());
  api.use(
    createInviteRoutes({
      link: corsOrigins.find((origin) => origin.startsWith('https://')) ?? corsOrigins[0] ?? null,
    }),
  );
  api.use(createAchievementRoutes());
  api.use(createCityRoutes());
  api.use(createReelsRoutes());
  api.use(createWeightRoutes());
  api.use(createWeatherRoutes({ weather }));
  api.use(createFitnessRoutes({ model: coachModel }));
  api.use(createReportRoutes({ model: coachModel }));
  api.use(createCoachRoutes({ model: coachModel }));
  api.use(createAccountRoutes());
  app.use(API_BASE_PATH, api);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
