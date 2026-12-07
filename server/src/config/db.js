import mongoose from 'mongoose';
import { env, isProduction } from './env.js';

const STATE_NAMES = ['disconnected', 'connected', 'connecting', 'disconnecting'];

export async function connectDatabase() {
  if (!env.mongodbUri) {
    console.warn('[db] MONGODB_URI is not set. Copy server/.env.example to server/.env and paste your MongoDB Atlas connection string.');
    console.warn('[db] The API will still start so you can open /api/v1/health, but database routes will not work yet.');
    return;
  }

  try {
    mongoose.set('strictQuery', true);
    // Production creates indexes only through `npm run sync-indexes`; dev and
    // tests keep the convenient automatic creation.
    mongoose.set('autoIndex', !isProduction);
    await mongoose.connect(env.mongodbUri);
    console.log('[db] Connected to MongoDB Atlas.');
  } catch (error) {
    console.error('[db] Could not connect to MongoDB Atlas.');
    console.error('[db] Usual causes: wrong password, special characters in the password not URL-encoded, or your IP is not on the Atlas Network Access allow-list (add your IP, or 0.0.0.0/0 for development only).');
    console.error(`[db] Details: ${error.message}`);
  }
}

export function databaseState() {
  return STATE_NAMES[mongoose.connection.readyState] || 'unknown';
}
