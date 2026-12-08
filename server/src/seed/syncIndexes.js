import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDatabase } from '../config/db.js';
import { syncAllIndexes } from '../config/indexes.js';
// Registers every Mongoose model (app.js imports all routers) for syncIndexes.
import '../app.js';

async function run() {
  if (!env.mongodbUri) {
    console.error('[sync-indexes] MONGODB_URI is not set. Add it to server/.env first.');
    process.exit(1);
  }
  await connectDatabase();
  try {
    const collections = await syncAllIndexes();
    console.log(`[sync-indexes] Indexes are in sync for: ${collections.join(', ')}`);
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((error) => {
  console.error('[sync-indexes] Failed:', error.message);
  process.exit(1);
});
