import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDatabase } from '../config/db.js';

async function run() {
  console.log('[seed] Eatly seed script (skeleton).');

  if (!env.mongodbUri) {
    console.log('[seed] MONGODB_URI is not set. Copy server/.env.example to server/.env and add your Atlas connection string first.');
    process.exit(0);
  }

  await connectDatabase();
  console.log('[seed] Connected. Demo data (admin, restaurants, customers, riders, coupons) will be added in Phase 1+.');
  await mongoose.disconnect();
  console.log('[seed] Done.');
}

run().catch((error) => {
  console.error('[seed] Failed:', error);
  process.exit(1);
});
