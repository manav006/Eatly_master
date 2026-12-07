import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDatabase } from '../config/db.js';
import { ROLES } from '../config/constants.js';
import { User } from '../modules/users/model.js';
import { normalizePhone } from '../utils/phone.js';

// Creates the first admin (or promotes an existing account). Works in every
// environment, including production - this is the bootstrap step for a new
// deployment. Run: npm run create-admin -- +919000000001
export async function createAdmin(rawPhone) {
  const phone = normalizePhone(rawPhone);
  if (!/^\+91\d{10}$/.test(phone)) {
    throw new Error('Enter a valid Indian mobile number, for example +919000000001');
  }

  const existing = await User.findOne({ phone });
  if (existing) {
    if (existing.role === ROLES.ADMIN) {
      return { created: false, promoted: false, phone, message: `${phone} is already an admin.` };
    }
    existing.role = ROLES.ADMIN;
    existing.isActive = true;
    await existing.save();
    return { created: false, promoted: true, phone, message: `Promoted ${phone} to admin.` };
  }

  await User.create({ phone, name: 'Admin', role: ROLES.ADMIN });
  return { created: true, promoted: false, phone, message: `Created a new admin account for ${phone}.` };
}

async function run() {
  const rawPhone = process.argv.slice(2).find((arg) => arg && !arg.startsWith('--'));
  if (!rawPhone) {
    console.error('[create-admin] Usage: npm run create-admin -- +919000000001');
    process.exit(1);
  }
  if (!env.mongodbUri) {
    console.error('[create-admin] MONGODB_URI is not set. Add it to server/.env first.');
    process.exit(1);
  }

  await connectDatabase();
  try {
    const result = await createAdmin(rawPhone);
    console.log(`[create-admin] ${result.message}`);
    console.log('[create-admin] Log in with this number and the OTP sent to it.');
  } finally {
    await mongoose.disconnect();
  }
}

const invokedDirectly = process.argv[1] && /createAdmin\.js$/.test(process.argv[1].replace(/\\/g, '/'));
if (invokedDirectly) {
  run().catch((error) => {
    console.error('[create-admin] Failed:', error.message);
    process.exit(1);
  });
}
