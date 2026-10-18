import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDatabase } from '../config/db.js';
import { User } from '../modules/users/model.js';

const DEMO_USERS = [
  { phone: '+919000000001', name: 'Eatly Admin', role: 'admin', email: 'admin@eatly.test' },
  { phone: '+919000000002', name: 'Asha Customer', role: 'customer', email: 'asha@eatly.test' },
  { phone: '+919000000003', name: 'Ravi Customer', role: 'customer', email: 'ravi@eatly.test' },
  { phone: '+919000000004', name: 'Sam Rider', role: 'rider', email: 'sam.rider@eatly.test' },
  { phone: '+919000000005', name: 'Neha Rider', role: 'rider', email: 'neha.rider@eatly.test' },
];

async function run() {
  console.log('[seed] Eatly seed script.');

  if (!env.mongodbUri) {
    console.log('[seed] MONGODB_URI is not set. Copy server/.env.example to server/.env and add your Atlas connection string first.');
    process.exit(0);
  }

  await connectDatabase();

  for (const data of DEMO_USERS) {
    const user = await User.findOneAndUpdate(
      { phone: data.phone },
      { $set: data },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    console.log(`[seed] ${user.role.padEnd(16)} ${user.phone}  ${user.name}`);
  }

  await mongoose.disconnect();

  console.log('');
  console.log('[seed] Done. Log in with OTP 123456 in development.');
  console.log('[seed] Fixed demo phone numbers:');
  for (const data of DEMO_USERS) {
    console.log(`[seed]   ${data.role.padEnd(16)} ${data.phone}`);
  }
}

run().catch((error) => {
  console.error('[seed] Failed:', error);
  process.exit(1);
});
