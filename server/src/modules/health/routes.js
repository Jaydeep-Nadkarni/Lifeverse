import { Router } from 'express';

export function createHealthRoutes({ isDatabaseReady }) {
  const router = Router();

  router.get('/health', (req, res) => {
    res.json({ data: { status: 'ok' } });
  });

  router.get('/ready', (req, res) => {
    const ready = isDatabaseReady();
    res.status(ready ? 200 : 503).json({
      data: {
        status: ready ? 'ready' : 'not_ready',
        checks: { database: ready ? 'up' : 'down' },
      },
    });
  });

  return router;
}
