import { describe, expect, it, vi } from 'vitest';
import { createDatabase } from '../src/database.js';

const logger = { info: vi.fn(), warn: vi.fn() };

function fakeClient(connect) {
  const client = { connection: { readyState: 0 }, disconnect: vi.fn(async () => {}) };
  client.connect = vi.fn(() => connect(client));
  return client;
}

describe('createDatabase', () => {
  it('keeps retrying until MongoDB accepts the connection', async () => {
    let attempts = 0;
    const client = fakeClient(async (self) => {
      attempts += 1;
      if (attempts < 3) throw new Error('refused');
      self.connection.readyState = 1;
    });
    const database = createDatabase({ uri: 'mongodb://x', logger, client, retryDelayMs: 1 });

    expect(database.isReady()).toBe(false);
    await database.connect();
    expect(client.connect).toHaveBeenCalledTimes(3);
    expect(database.isReady()).toBe(true);
  });

  it.each([
    ['mongodb+srv://user:pass@host.example.net', 'lifeverse'],
    ['mongodb+srv://user:pass@host.example.net/', 'lifeverse'],
    ['mongodb+srv://user:pass@host.example.net/?appName=x', 'lifeverse'],
    ['mongodb://a:27017,b:27017/custom?replicaSet=rs', undefined],
  ])('for %s sets the database name to %s', async (uri, dbName) => {
    const client = fakeClient(async () => {});
    await createDatabase({ uri, logger, client }).connect();
    expect(client.connect.mock.calls[0][1].dbName).toBe(dbName);
  });

  it('stops retrying on disconnect', async () => {
    const client = fakeClient(async () => {
      throw new Error('refused');
    });
    const database = createDatabase({ uri: 'mongodb://x', logger, client, retryDelayMs: 60_000 });

    const connecting = database.connect();
    await database.disconnect();
    await connecting;
    expect(client.connect).toHaveBeenCalledTimes(1);
    expect(client.disconnect).toHaveBeenCalledTimes(1);
  });
});
