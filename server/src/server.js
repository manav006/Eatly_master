import http from 'node:http';
import app from './app.js';
import { env } from './config/env.js';
import { connectDatabase, databaseState } from './config/db.js';
import { ensureDefaultSettings } from './modules/settings/service.js';

async function start() {
  await connectDatabase();

  try {
    await ensureDefaultSettings();
    console.log('[server] Platform settings are in place (defaults inserted where missing).');
  } catch (error) {
    console.warn('[server] Could not seed default settings:', error.message);
  }

  const server = http.createServer(app);

  server.listen(env.port, () => {
    console.log(`[server] Eatly API running in ${env.nodeEnv} mode`);
    console.log(`[server] Health: http://localhost:${env.port}/api/v1/health`);
    console.log(`[server] Allowing client origin: ${env.clientUrl}`);
    console.log(`[server] Database: ${databaseState()}`);
  });
}

start().catch((error) => {
  console.error('[server] Failed to start:', error);
  process.exit(1);
});
