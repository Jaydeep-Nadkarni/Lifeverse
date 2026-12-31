import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { AppError, errorHandler } from '../src/http/errors.js';
import { createLogger } from '../src/logger.js';

function buildApp({ ready = true, logger = createLogger('silent') } = {}) {
  return createApp({
    logger,
    isDatabaseReady: () => ready,
    corsOrigins: ['https://app.example.com'],
  });
}

describe('health', () => {
  it('reports the process as alive even when the database is down', async () => {
    const res = await request(buildApp({ ready: false })).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: { status: 'ok' } });
  });

  it('is ready only when the database is up', async () => {
    const up = await request(buildApp()).get('/api/v1/ready');
    expect(up.status).toBe(200);
    expect(up.body.data).toEqual({ status: 'ready', checks: { database: 'up' } });

    const down = await request(buildApp({ ready: false })).get('/api/v1/ready');
    expect(down.status).toBe(503);
    expect(down.body.data).toEqual({ status: 'not_ready', checks: { database: 'down' } });
  });
});

describe('cors', () => {
  it('allows only the configured web origin', async () => {
    const allowed = await request(buildApp())
      .get('/api/v1/health')
      .set('Origin', 'https://app.example.com');
    expect(allowed.headers['access-control-allow-origin']).toBe('https://app.example.com');

    const other = await request(buildApp())
      .get('/api/v1/health')
      .set('Origin', 'https://evil.example.com');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('errors', () => {
  it('returns the standard shape for an unknown route', async () => {
    const res = await request(buildApp()).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
  });

  it('rejects malformed JSON', async () => {
    const res = await request(buildApp())
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{"a":');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('rejects bodies over the limit', async () => {
    const res = await request(buildApp())
      .post('/api/v1/health')
      .send({ text: 'x'.repeat(101 * 1024) });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('hides unexpected failures but keeps deliberate ones', async () => {
    const log = { error: vi.fn() };
    const app = express();
    app.use((req, res, next) => {
      req.log = log;
      next();
    });
    app.get('/crash', () => {
      throw new Error('secret driver detail');
    });
    app.get('/conflict', () => {
      throw new AppError(409, 'CONFLICT', 'Already archived.');
    });
    app.use(errorHandler);

    const crash = await request(app).get('/crash');
    expect(crash.status).toBe(500);
    expect(crash.text).not.toContain('secret driver detail');
    expect(log.error).toHaveBeenCalledTimes(1);

    const conflict = await request(app).get('/conflict');
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.message).toBe('Already archived.');
  });
});

describe('logging', () => {
  it('never writes credentials to the log', async () => {
    const lines = [];
    const logger = createLogger('info', { write: (line) => lines.push(line) });
    await request(buildApp({ logger }))
      .get('/api/v1/health')
      .set('Authorization', 'Bearer token-abc')
      .set('Cookie', 'sid=cookie-abc');

    const output = lines.join('');
    expect(output).toContain('/api/v1/health');
    expect(output).not.toContain('token-abc');
    expect(output).not.toContain('cookie-abc');
  });
});
