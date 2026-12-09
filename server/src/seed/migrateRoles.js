import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDatabase } from '../config/db.js';
import { User } from '../modules/users/model.js';

// One-off migration to the capability model: every account is a customer
// first. Old restaurant_owner / restaurant_staff / rider stored roles become
// customer; their restaurant and rider profile documents are untouched, so
// the capabilities keep working. Safe to run repeatedly.
// Usage: npm run migrate-roles
export async function migrateRoles() {
  const result = await User.updateMany(
    { role: { $in: ['restaurant_owner', 'restaurant_staff', 'rider'] } },
    { $set: { role: 'customer' } }
  );
  return { modified: result.modifiedCount || 0 };
}

async function run() {
  if (!env.mongodbUri) {
    console.error('[migrate-roles] MONGODB_URI is not set. Add it to server/.env first.');
    process.exit(1);
  }
  await connectDatabase();
  try {
    const { modified } = await migrateRoles();
    console.log(`[migrate-roles] Converted ${modified} user(s) to customer (restaurant/rider profiles untouched).`);
  } finally {
    await mongoose.disconnect();
  }
}

const invokedDirectly =
  process.argv[1] && /migrateRoles\.js$/.test(process.argv[1].replace(/\\/g, '/'));
if (invokedDirectly) {
  run().catch((error) => {
    console.error('[migrate-roles] Failed:', error.message);
    process.exit(1);
  });
}
