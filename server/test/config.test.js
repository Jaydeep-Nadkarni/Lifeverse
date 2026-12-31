import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

describe('loadConfig', () => {
  it('uses local defaults outside production', () => {
    expect(loadConfig({})).toEqual({
      port: 4000,
      logLevel: 'info',
      mongodbUri: 'mongodb://127.0.0.1:27017/lifeverse',
      corsOrigins: ['http://localhost:5173'],
      googleClientId: undefined,
      trustProxyHops: 0,
    });
  });

  it.each([undefined, ''])('requires every production setting (value %j)', (value) => {
    const load = () =>
      loadConfig({
        NODE_ENV: 'production',
        MONGODB_URI: value,
        CORS_ORIGINS: value,
        GOOGLE_CLIENT_ID: value,
      });
    expect(load).toThrow(/MONGODB_URI: is required/);
    expect(load).toThrow(/CORS_ORIGINS: is required/);
    expect(load).toThrow(/GOOGLE_CLIENT_ID: is required/);
  });

  it('reads several web origins', () => {
    const config = loadConfig({ CORS_ORIGINS: 'https://a.example.com, https://b.example.com' });
    expect(config.corsOrigins).toEqual(['https://a.example.com', 'https://b.example.com']);
  });

  it.each(['*', 'https://a.example.com/', 'a.example.com', 'https://a.example.com,'])('rejects origin %j', (value) => {
    expect(() => loadConfig({ CORS_ORIGINS: value })).toThrow(/CORS_ORIGINS/);
  });

  it('names the bad variable without printing its value', () => {
    let message = '';
    try {
      loadConfig({ MONGODB_URI: 'postgres://user:hunter2@host/db', PORT: 'abc' });
    } catch (error) {
      message = error.message;
    }
    expect(message).toContain('MONGODB_URI');
    expect(message).toContain('PORT');
    expect(message).not.toContain('hunter2');
  });
});
