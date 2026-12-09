// THROWAWAY headless-verification launcher (deleted after use, never committed).
// Boots the real API against an in-memory MongoDB with fake email transport.
import { MongoMemoryServer } from 'mongodb-memory-server';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const mongod = await MongoMemoryServer.create();
const uri = mongod.getUri('eatly_verify');
process.env.NODE_ENV = 'development';
process.env.PORT = '5055';
process.env.MONGODB_URI = uri;
process.env.JWT_SECRET = 'verify-access-secret-0123456789ab';
process.env.JWT_REFRESH_SECRET = 'verify-refresh-secret-0123456789a';
process.env.CLIENT_URL = 'http://localhost:4173';
process.env.PHONE_OTP_MODE = 'fixed';
process.env.EMAIL_OTP_MODE = 'smtp';
process.env.DEMO_MODE = 'false';
process.env.SUPER_ADMIN_EMAIL = 'owner@verify.test';
delete process.env.SUPER_ADMIN_PHONE;

const appMod = await import('./src/app.js');
const app = appMod.default;
const { connectDatabase } = await import('./src/config/db.js');
const { initSocket } = await import('./src/realtime/socket.js');
const { setMailTransport } = await import('./src/services/mail.service.js');
const { User } = await import('./src/modules/users/model.js');
const { Restaurant } = await import('./src/modules/restaurants/model.js');
const { RiderProfile } = await import('./src/modules/delivery/model.js');
const { ensureDefaultSettings } = await import('./src/modules/settings/service.js');

const mailFile = path.join(os.tmpdir(), 'eatly-verify-mail.json');
setMailTransport({
  sendMail: async (message) => {
    const body = `${message.text || ''}\n${message.html || ''}`;
    const match = body.match(/\b\d{6}\b/);
    fs.writeFileSync(mailFile, JSON.stringify({ to: message.to, otp: match ? match[0] : null, at: Date.now() }));
    return { messageId: 'verify-fake' };
  },
});

await connectDatabase();
await User.init();
await ensureDefaultSettings();

const customer = await User.create({ phone: '+919000000101', name: 'Verify Customer' });
const owner = await User.create({ phone: '+919000000102', name: 'Verify Owner', email: 'owner2@verify.test' });
await Restaurant.create({
  owner: owner._id,
  name: 'Verify Bistro',
  slug: 'verify-bistro',
  status: 'approved',
  isOpen: true,
  cuisines: ['Indian'],
  costForTwo: 60000,
  address: { line1: '1 Verify Street', city: 'Vadodara', pincode: '390001' },
  location: { type: 'Point', coordinates: [73.1812, 22.3072] },
  hours: [],
});
const riderUser = await User.create({ phone: '+919000000103', name: 'Verify Rider' });
await RiderProfile.create({
  user: riderUser._id,
  vehicleType: 'bike',
  vehicleNo: 'GJ06ZZ9999',
  licenseNo: 'GJ0620209999',
  kycStatus: 'approved',
});

import http from 'node:http';
const server = http.createServer(app);
initSocket(server);
server.listen(5055, () => {
  console.log('[verify] API on http://localhost:5055 db:', uri);
  console.log('[verify] customer +919000000101, owner +919000000102 (Verify Bistro), rider +919000000103, super-admin email owner@verify.test');
  console.log('[verify] customer id:', String(customer._id));
});
