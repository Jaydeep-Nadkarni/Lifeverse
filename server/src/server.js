import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createDatabase } from './database.js';
import { createLogger } from './logger.js';

const config = loadConfig(process.env);
const logger = createLogger(config.logLevel);
const database = createDatabase({ uri: config.mongodbUri, logger });
const app = createApp({
  logger,
  isDatabaseReady: database.isReady,
  corsOrigins: config.corsOrigins,
});

const server = app.listen(config.port, (error) => {
  if (error) {
    logger.fatal({ err: error }, 'API could not start');
    process.exit(1);
  }
  logger.info({ port: server.address().port }, 'API listening');
});
database.connect();

let stopping = false;
async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  logger.info({ signal }, 'API shutting down');
  await new Promise((resolve) => server.close(resolve));
  await database.disconnect();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
