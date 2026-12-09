import mongoose from 'mongoose';
import { env, currentSuperAdminEmail } from '../config/env.js';
import { connectDatabase } from '../config/db.js';
import { User } from '../modules/users/model.js';
import { normalizePhone } from '../utils/phone.js';

// Creates or promotes an admin account. Works in every environment,
// including production - this is the bootstrap step for a new deployment.
// Usage: npm run create-admin -- you@example.com [+919000000001]
export async function createAdmin(...args) {
  const rawEmail = args.find((arg) => typeof arg === 'string' && arg.includes('@'));
  const rawPhone = args.find(
    (arg) => typeof arg === 'string' && !arg.includes('@') && arg.trim()
  );
  const email = rawEmail ? rawEmail.trim().toLowerCase() : '';
  const phone = rawPhone ? normalizePhone(rawPhone) : '';

  if (!email && !/^\d{10}$/.test(phone.replace(/^\+91/, '').replace(/^\+/, ''))) {
    throw new Error('Enter a valid Indian mobile number (or an email address), for example +919000000001');
  }
  if (phone && !/^\+91\d{10}$/.test(phone)) {
    throw new Error('Enter a valid Indian mobile number, for example +919000000001');
  }

  const find = email ? { email } : { phone };
  const isSuper = Boolean(email && currentSuperAdminEmail() === email);
  const existing = await User.findOne(find);
  if (existing) {
    const changed = existing.role !== 'admin' || (isSuper && !existing.isSuperAdmin);
    existing.role = 'admin';
    if (isSuper) existing.isSuperAdmin = true;
    existing.isActive = true;
    if (phone && !existing.phone) existing.phone = phone;
    if (email && !existing.email) existing.email = email;
    if (changed) await existing.save();
    return {
      created: false,
      promoted: changed,
      email: existing.email || email,
      phone: existing.phone || phone,
      message: changed
        ? `Promoted ${email || phone} to admin.`
        : `${email || phone} is already an admin.`,
    };
  }

  await User.create({
    ...(email ? { email } : {}),
    ...(phone ? { phone } : {}),
    name: 'Admin',
    role: 'admin',
    isSuperAdmin: isSuper,
  });
  return {
    created: true,
    promoted: false,
    email,
    phone,
    message: `Created a new admin account for ${email || phone}.`,
  };
}

async function run() {
  const args = process.argv.slice(2).filter((arg) => arg && !arg.startsWith('--'));
  if (!args.length) {
    console.error('[create-admin] Usage: npm run create-admin -- you@example.com [+919000000001]');
    process.exit(1);
  }
  if (!env.mongodbUri) {
    console.error('[create-admin] MONGODB_URI is not set. Add it to server/.env first.');
    process.exit(1);
  }

  await connectDatabase();
  try {
    const result = await createAdmin(...args);
    console.log(`[create-admin] ${result.message}`);
    console.log('[create-admin] Log in with a real emailed/SMS code for that account (admin requires real verification).');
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
