import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { API_BASE_PATH } from './constants.js';
import { errorHandler, notFoundHandler } from './http/errors.js';
import { createHealthRoutes } from './modules/health/routes.js';

export function createApp({ logger, isDatabaseReady, corsOrigins }) {
  const app = express();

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

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
