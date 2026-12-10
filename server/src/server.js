import http from 'node:http';
import mongoose from 'mongoose';
import app from './app.js';
import { env, isProduction } from './config/env.js';
import { assertProductionEnv, assertOtpModeConfig } from './config/productionEnv.js';
import { connectDatabase } from './config/db.js';
import { checkRequiredIndexes } from './config/indexes.js';
import { ensureDefaultSettings } from './modules/settings/service.js';
import { initSocket } from './realtime/socket.js';
import { startSweeps, stopSweeps } from './jobs/sweeps.js';
import { initSentry, captureException } from './monitoring/sentry.js';
import { logger } from './utils/logger.js';

assertProductionEnv();
assertOtpModeConfig();
await initSentry();

let httpServer = null;
let ioServer = null;
let shuttingDown = false;

async function shutdown(signal, exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`[server] ${signal} received - shutting down gracefully.`);

  const withTimeout = (promise, ms) =>
    Promise.race([promise, new Promise((resolve) => setTimeout(resolve, ms))]).catch(() => {});

  try {
    stopSweeps();
    if (ioServer) ioServer.close();
    if (httpServer) await withTimeout(new Promise((resolve) => httpServer.close(resolve)), 8000);
    await withTimeout(mongoose.disconnect(), 8000);
    logger.info('[server] Closed cron jobs, Socket.IO, HTTP server and MongoDB.');
  } catch (error) {
    logger.error('[server] Error during shutdown', { error });
  }

  process.exit(exitCode);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => {
  logger.error('[server] Unhandled promise rejection', { reason });
  shutdown('unhandledRejection', 1);
});
process.on('uncaughtException', (error) => {
  logger.error('[server] Uncaught exception', { error });
  shutdown('uncaughtException', 1);
});

async function start() {
  await connectDatabase();

  // Production never auto-creates indexes: fail fast with an exact command.
  await checkRequiredIndexes({ failOnMissing: isProduction });

  try {
    await ensureDefaultSettings();
    logger.info('[server] Platform settings are in place (defaults inserted where missing).');
  } catch (error) {
    logger.warn('[server] Could not seed default settings', { error });
  }

  httpServer = http.createServer(app);
  ioServer = initSocket(httpServer);
  startSweeps();

  // Bind to all interfaces so Render/Railway can reach the container.
  httpServer.listen(env.port, '0.0.0.0', () => {
    logger.info(`[server] Eatly API running in ${env.nodeEnv} mode`, {
      port: env.port,
      clientUrl: env.clientUrl,
      trustProxy: env.trustProxy,
      phoneOtpMode: process.env.PHONE_OTP_MODE || env.phoneOtpMode,
      emailOtpMode: process.env.EMAIL_OTP_MODE || env.emailOtpMode,
      demoMode: env.demoMode,
    });
    logger.info(`[server] Health check: /api/v1/health (port ${env.port})`);
    logger.info('[server] Socket.IO ready on the same port (order updates in real time)');
    logger.info('[server] Reminder: run exactly ONE API instance (Socket.IO, rate limits and cron are in memory).');
  });
}

start().catch((error) => {
  logger.error('[server] Failed to start', { error });
  process.exit(1);
});
