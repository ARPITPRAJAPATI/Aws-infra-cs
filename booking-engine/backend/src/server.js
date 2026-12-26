import { env } from './config/env.js';
import { createApp } from './app.js';
import { runMigrations } from './db/migrate.js';
import { closePool } from './db/pool.js';
import { logger } from './utils/logger.js';

let server = null;
let isShuttingDown = false;

async function start() {
  await runMigrations();

  const app = createApp();
  server = app.listen(env.port, '0.0.0.0', () => {
    logger.info('Booking engine server started', {
      port: env.port,
      nodeEnv: env.nodeEnv,
      paymentMode: env.paymentMode,
      version: env.appVersion,
    });
  });
}

function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info('Shutdown signal received, draining connections', { signal });

  const forceTimer = setTimeout(() => {
    logger.error('Graceful shutdown timed out, forcing exit');
    process.exit(1);
  }, 10_000);
  forceTimer.unref();

  if (server) {
    server.close(async (err) => {
      if (err) {
        logger.error('Error closing HTTP server', { error: err.message });
      }
      try {
        await closePool();
        logger.info('PostgreSQL pool closed cleanly');
        process.exit(err ? 1 : 0);
      } catch (dbErr) {
        logger.error('Error closing PostgreSQL pool', { error: dbErr.message });
        process.exit(1);
      }
    });
  } else {
    process.exit(0);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

start().catch(async (err) => {
  logger.error('Fatal startup error', { error: err.message, stack: err.stack });
  await closePool().catch(() => {});
  process.exit(1);
});
