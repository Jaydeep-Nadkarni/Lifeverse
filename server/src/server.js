import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createDatabase } from './database.js';
import { createLogger } from './logger.js';
import { createModel } from './modules/ai/providers.js';
import { createGoogleVerifier } from './modules/auth/google.js';

const config = loadConfig(process.env);
const logger = createLogger(config.logLevel);
const database = createDatabase({ uri: config.mongodbUri, logger });
const coachModel = createModel(config);
const app = createApp({
  logger,
  isDatabaseReady: database.isReady,
  corsOrigins: config.corsOrigins,
  verifyGoogleCredential: config.googleClientId && createGoogleVerifier(config.googleClientId),
  coachModel,
  trustProxyHops: config.trustProxyHops,
});

const server = app.listen(config.port, (error) => {
  if (error) {
    logger.fatal({ err: error }, 'API could not start');
    process.exit(1);
  }
  logger.info({ port: server.address().port }, 'API listening');
});
database.connect();
if (!config.googleClientId) logger.warn('GOOGLE_CLIENT_ID is not set, so nobody can sign in');
if (!coachModel) {
  logger.warn('GROQ_API_KEY and OPENROUTER_API_KEY are not set, so the Coach cannot chat');
}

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
