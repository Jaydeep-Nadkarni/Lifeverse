import { setTimeout as sleep } from 'node:timers/promises';
import mongoose from 'mongoose';

const CONNECTED = 1;

// Retries the first connection in the background so the API can report "not ready"
// while MongoDB is down. After that, the driver reconnects by itself.
export function createDatabase({ uri, logger, client = mongoose, retryDelayMs = 5000 }) {
  const stop = new AbortController();

  return {
    isReady: () => client.connection.readyState === CONNECTED,

    async connect() {
      while (!stop.signal.aborted) {
        try {
          await client.connect(uri, { serverSelectionTimeoutMS: 5000 });
          logger.info('MongoDB connected');
          return;
        } catch (error) {
          if (stop.signal.aborted) return;
          logger.warn({ reason: error.name }, 'MongoDB unavailable, retrying');
          await sleep(retryDelayMs, undefined, { signal: stop.signal }).catch(() => {});
        }
      }
    },

    async disconnect() {
      stop.abort();
      await client.disconnect();
    },
  };
}
