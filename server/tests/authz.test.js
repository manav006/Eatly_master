import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from '@jest/globals';
import http from 'node:http';
import request from 'supertest';
import { io as ioClient } from 'socket.io-client';
import app from '../src/app.js';
import { initSocket } from '../src/realtime/socket.js';
import { startTestDb, stopTestDb, clearTestDb } from './db.js';
import { User } from '../src/modules/users/model.js';
import { RiderProfile } from '../src/modules/delivery/model.js';
import { AdminInvite } from '../src/modules/admin/team.model.js';
import { OtpRequest } from '../src/modules/auth/model.js';
import { setMailTransport } from '../src/services/mail.service.js';
import { signAccessToken } from '../src/utils/token.js';
import { seedRestaurant, seedMenuItem } from './helpers/phase4.js';

const API = '/api/v1';
const MANAGED_ENV = ['PHONE_OTP_MODE', 'EMAIL_OTP_MODE', 'DEMO_MODE', 'NODE_ENV', 'SUPER_ADMIN_EMAIL', 'SUPER_ADMIN_PHONE'];
const savedEnv = Object.fromEntries(MANAGED_ENV.map((key) => [key, process.env[key]]));

const sent = [];
const fakeTransport = {
  sendMail: async (message) => {
    sent.push(message);
    return { messageId: 'fake-message-id' };
  },
};

// The API never returns the email OTP, so tests read it from the delivered mail.
function lastEmailOtp(to) {
  const message = [...sent].reverse().find((mail) => !to || mail.to === to);
  const match = `${message?.text || ''}\n${message?.html || ''}`.match(/\b\d{6}\b/);
  if (!match) throw new Error(`No OTP found in the email sent to ${to}`);
  return match[0];
}

beforeAll(async () => {
  await startTestDb();
  await User.init();
});
afterAll(stopTestDb);
beforeEach(async () => {
  await clearTestDb();
  process.env.PHONE_OTP_MODE = 'fixed';
  process.env.EMAIL_OTP_MODE = 'smtp';
  process.env.DEMO_MODE = 'false';
  delete process.env.SUPER_ADMIN_EMAIL;
  delete process.env.SUPER_ADMIN_PHONE;
  sent.length = 0;
  setMailTransport(fakeTransport);
});
afterEach(() => {
  for (const key of MANAGED_ENV) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
  setMailTransport(null);
});

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

async function loginByEmail(email) {
  const requested = await request(app).post(`${API}/auth/otp/request`).send({ email });
  expect(requested.status).toBe(200);
  const verified = await request(app)
    .post(`${API}/auth/otp/verify`)
    .send({ email, otp: lastEmailOtp(email) });
  expect(verified.status).toBe(200);
  return verified.body.data;
}

describe('mass assignment protection', () => {
  test('role/admin fields sent at login are ignored', async () => {
    const requested = await request(app)
      .post(`${API}/auth/otp/request`)
      .send({ phone: '9000000040', role: 'admin', isAdmin: true });
    expect(requested.status).toBe(200);

    const verified = await request(app)
      .post(`${API}/auth/otp/verify`)
      .send({
        phone: '9000000040',
        otp: '123456',
        role: 'admin',
        isAdmin: true,
        isSuperAdmin: true,
        capabilities: { isAdmin: true },
      });
    expect(verified.status).toBe(200);
    expect(verified.body.data.user.role).toBe('customer');
    expect(verified.body.data.user.capabilities.isAdmin).toBe(false);
    expect(verified.body.data.user.capabilities.isSuperAdmin).toBe(false);

    const dashboard = await request(app)
      .get(`${API}/admin/dashboard`)
      .set(auth(verified.body.data.accessToken));
    expect(dashboard.status).toBe(403);
  });

  test('PATCH /users/me cannot set role or admin flags', async () => {
    const user = await User.create({ phone: '+919000000041', name: 'Plain' });
    const res = await request(app)
      .patch(`${API}/users/me`)
      .set(auth(signAccessToken(user)))
      .send({ name: 'Still Plain', role: 'admin', isSuperAdmin: true, isAdmin: true });
    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe('customer');
    expect(res.body.data.capabilities.isAdmin).toBe(false);
  });
});

describe('admin authMethod rule', () => {
  async function makeAdmin() {
    return User.create({ email: 'boss-admin@example.com', name: 'Boss', role: 'admin' });
  }

  test('a fixed_otp admin session is rejected in demo mode and production, allowed in plain development', async () => {
    const admin = await makeAdmin();
    const fixedToken = signAccessToken(admin, { authMethod: 'fixed_otp' });

    process.env.DEMO_MODE = 'true';
    const demo = await request(app).get(`${API}/admin/dashboard`).set(auth(fixedToken));
    expect(demo.status).toBe(403);
    expect(demo.body.error.code).toBe('ADMIN_REAL_LOGIN_REQUIRED');

    process.env.DEMO_MODE = 'false';
    process.env.NODE_ENV = 'production';
    const prod = await request(app).get(`${API}/admin/dashboard`).set(auth(fixedToken));
    expect(prod.status).toBe(403);
    expect(prod.body.error.code).toBe('ADMIN_REAL_LOGIN_REQUIRED');
    process.env.NODE_ENV = 'test';

    const dev = await request(app).get(`${API}/admin/dashboard`).set(auth(fixedToken));
    expect(dev.status).toBe(200);
  });

  test('an email_otp admin session works even in demo mode', async () => {
    const admin = await makeAdmin();
    process.env.DEMO_MODE = 'true';
    const token = signAccessToken(admin, { authMethod: 'email_otp' });
    const res = await request(app).get(`${API}/admin/dashboard`).set(auth(token));
    expect(res.status).toBe(200);
  });

  test('blocked users are rejected immediately', async () => {
    const user = await User.create({ phone: '+919000000042', name: 'Blocked', isActive: false });
    const res = await request(app).get(`${API}/users/me`).set(auth(signAccessToken(user)));
    expect(res.status).toBe(401);
  });
});

describe('super admin bootstrap and invites', () => {
  test('SUPER_ADMIN_EMAIL becomes super admin only after real email verification', async () => {
    process.env.SUPER_ADMIN_EMAIL = 'Owner@Example.com';

    const session = await loginByEmail('owner@example.com');
    expect(session.user.capabilities.isAdmin).toBe(true);
    expect(session.user.capabilities.isSuperAdmin).toBe(true);
    expect(session.authMethod).toBe('email_otp');

    const dashboard = await request(app)
      .get(`${API}/admin/dashboard`)
      .set(auth(session.accessToken));
    expect(dashboard.status).toBe(200);
  });

  test('an invited email becomes admin on real verification, only once', async () => {
    const inviter = await User.create({ email: 'inviter@example.com', name: 'Inviter', role: 'admin', isSuperAdmin: true });
    const invite = await AdminInvite.create({
      email: 'invited@example.com',
      invitedBy: inviter._id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    const session = await loginByEmail('invited@example.com');
    expect(session.user.capabilities.isAdmin).toBe(true);
    expect(session.user.capabilities.isSuperAdmin).toBe(false);

    const used = await AdminInvite.findById(invite._id);
    expect(used.usedAt).toBeInstanceOf(Date);
    const usedAt = used.usedAt.getTime();

    // Clear the 60s resend cooldown rows so the second login can proceed.
    await OtpRequest.deleteMany({ identifier: 'email:invited@example.com' });
    await loginByEmail('invited@example.com');
    const again = await AdminInvite.findById(invite._id);
    expect(again.usedAt.getTime()).toBe(usedAt);
  });

  test('an expired invite does not grant admin', async () => {
    const inviter = await User.create({ email: 'inviter2@example.com', name: 'Inviter2', role: 'admin', isSuperAdmin: true });
    await AdminInvite.create({
      email: 'late@example.com',
      invitedBy: inviter._id,
      expiresAt: new Date(Date.now() - 1000),
    });

    const session = await loginByEmail('late@example.com');
    expect(session.user.capabilities.isAdmin).toBe(false);
  });
});

describe('admin team management', () => {
  async function makeSuperSession() {
    process.env.SUPER_ADMIN_EMAIL = 'super@example.com';
    return loginByEmail('super@example.com');
  }

  test('super admin can invite, the invitee becomes admin, and removal applies on the next request', async () => {
    const superb = await makeSuperSession();
    const headers = auth(superb.accessToken);

    const invited = await request(app)
      .post(`${API}/admin/admins`)
      .set(headers)
      .send({ email: 'NewBoss@Example.com' });
    expect(invited.status).toBe(200);
    expect(invited.body.data.invite.email).toBe('newboss@example.com');

    const listed = await request(app).get(`${API}/admin/admins`).set(headers);
    expect(listed.status).toBe(200);
    expect(listed.body.data.admins.some((admin) => admin.isSuperAdmin)).toBe(true);
    expect(listed.body.data.invites.map((invite) => invite.email)).toContain('newboss@example.com');

    const bossSession = await loginByEmail('newboss@example.com');
    expect(bossSession.user.capabilities.isAdmin).toBe(true);
    const dash = await request(app).get(`${API}/admin/dashboard`).set(auth(bossSession.accessToken));
    expect(dash.status).toBe(200);

    const removed = await request(app)
      .delete(`${API}/admin/admins/${bossSession.user.id}`)
      .set(headers);
    expect(removed.status).toBe(200);

    const after = await request(app).get(`${API}/admin/dashboard`).set(auth(bossSession.accessToken));
    expect(after.status).toBe(403);
  });

  test('the super admin cannot be removed and cannot remove themselves', async () => {
    const superb = await makeSuperSession();
    const res = await request(app)
      .delete(`${API}/admin/admins/${superb.user.id}`)
      .set(auth(superb.accessToken));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('SUPER_ADMIN_PROTECTED');
  });

  test('a non-super admin cannot manage the team but can list it', async () => {
    await makeSuperSession();
    const plainAdmin = await User.create({
      email: 'plain-admin@example.com',
      name: 'Plain Admin',
      role: 'admin',
    });
    const headers = auth(signAccessToken(plainAdmin, { authMethod: 'email_otp' }));

    const listed = await request(app).get(`${API}/admin/admins`).set(headers);
    expect(listed.status).toBe(200);
    expect(listed.body.data.admins.length).toBeGreaterThanOrEqual(1);

    const create = await request(app)
      .post(`${API}/admin/admins`)
      .set(headers)
      .send({ email: 'someone@example.com' });
    expect(create.status).toBe(403);
  });

  test('an invite can be cancelled', async () => {
    const superb = await makeSuperSession();
    const headers = auth(superb.accessToken);
    const invited = await request(app)
      .post(`${API}/admin/admins`)
      .set(headers)
      .send({ email: 'cancel-me@example.com' });
    expect(invited.status).toBe(200);

    const cancelled = await request(app)
      .delete(`${API}/admin/admin-invites/${invited.body.data.invite.id}`)
      .set(headers);
    expect(cancelled.status).toBe(200);

    const listed = await request(app).get(`${API}/admin/admins`).set(headers);
    expect(listed.body.data.invites.map((invite) => invite.email)).not.toContain('cancel-me@example.com');
  });
});

describe('capability guards', () => {
  test('restaurant routes 403 without a restaurant and work for owners', async () => {
    const plain = await User.create({ phone: '+919000000050', name: 'No Restaurant' });
    const denied = await request(app)
      .patch(`${API}/restaurant-portal/me`)
      .set(auth(signAccessToken(plain)))
      .send({ name: 'Nope' });
    expect(denied.status).toBe(403);

    const restaurant = await seedRestaurant();
    const owner = await User.findById(restaurant.owner);
    const ok = await request(app)
      .patch(`${API}/restaurant-portal/me`)
      .set(auth(signAccessToken(owner)))
      .send({ name: restaurant.name });
    expect(ok.status).toBe(200);
  });

  test('rider routes 403 without a profile and work with one', async () => {
    const plain = await User.create({ phone: '+919000000051', name: 'No Profile' });
    const denied = await request(app).get(`${API}/rider/offers`).set(auth(signAccessToken(plain)));
    expect(denied.status).toBe(403);

    const withProfile = await User.create({ phone: '+919000000052', name: 'Has Profile' });
    await RiderProfile.create({
      user: withProfile._id,
      vehicleType: 'bike',
      vehicleNo: 'GJ06ZZ0003',
      licenseNo: 'GJ0620203333',
      kycStatus: 'approved',
    });
    const ok = await request(app)
      .get(`${API}/rider/offers`)
      .set(auth(signAccessToken(withProfile)));
    expect(ok.status).toBe(200);
  });

  test('a restaurant owner can still place a customer order', async () => {
    const restaurant = await seedRestaurant({ isOpen: true });
    const item = await seedMenuItem(restaurant, { price: 20000, isAvailable: true });
    const owner = await User.findById(restaurant.owner);
    owner.addresses.push({
      label: 'Home',
      line1: '1 Demo Street',
      city: 'Vadodara',
      pincode: '391001',
      location: { type: 'Point', coordinates: [73.1812, 22.3072] },
      isDefault: true,
    });
    await owner.save();
    const headers = auth(signAccessToken(owner));

    const added = await request(app)
      .post(`${API}/cart/items`)
      .set(headers)
      .send({ restaurantId: String(restaurant._id), menuItemId: String(item._id), quantity: 1 });
    expect(added.status).toBe(201);

    const placed = await request(app)
      .post(`${API}/orders`)
      .set(headers)
      .send({ addressId: String(owner.addresses[0]._id) });
    expect(placed.status).toBe(201);
  });

  test('/users/me capabilities are computed fresh (no re-login needed)', async () => {
    const user = await User.create({ phone: '+919000000053', name: 'Fresh Caps' });
    const headers = auth(signAccessToken(user));

    const before = await request(app).get(`${API}/users/me`).set(headers);
    expect(before.body.data.capabilities.rider).toBeNull();

    await RiderProfile.create({
      user: user._id,
      vehicleType: 'bike',
      vehicleNo: 'GJ06ZZ0004',
      licenseNo: 'GJ0620204444',
    });

    const after = await request(app).get(`${API}/users/me`).set(headers);
    expect(after.body.data.capabilities.rider).toBeTruthy();
    expect(after.body.data.areas).toContain('rider');
  });
});

describe('socket rooms follow capabilities and authMethod', () => {
  let server;
  let ioServer;
  let port;
  const clients = [];

  beforeAll(async () => {
    server = http.createServer(app);
    ioServer = initSocket(server);
    await new Promise((resolve) => server.listen(0, resolve));
    port = server.address().port;
  });

  afterAll(async () => {
    for (const client of clients) client.close();
    ioServer.close();
    await new Promise((resolve) => server.close(resolve));
  });

  function connect(token) {
    const socket = ioClient(`http://localhost:${port}`, {
      auth: token ? { token } : {},
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
    });
    clients.push(socket);
    return socket;
  }

  function waitFor(socket, event, timeout = 6000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), timeout);
      socket.once(event, (payload) => {
        clearTimeout(timer);
        resolve(payload);
      });
    });
  }

  test('admin room rejects fixed_otp in demo mode but accepts email_otp', async () => {
    const admin = await User.create({ email: 'socket-admin@example.com', name: 'Socket Admin', role: 'admin' });
    process.env.DEMO_MODE = 'true';

    const fixedSocket = connect(signAccessToken(admin, { authMethod: 'fixed_otp' }));
    await waitFor(fixedSocket, 'connect');
    const fixedPing = waitFor(fixedSocket, 'admin:test-ping', 900).catch(() => null);
    ioServer.to('admin').emit('admin:test-ping', { n: 1 });
    expect(await fixedPing).toBeNull();

    const emailSocket = connect(signAccessToken(admin, { authMethod: 'email_otp' }));
    await waitFor(emailSocket, 'connect');
    const emailPing = waitFor(emailSocket, 'admin:test-ping');
    ioServer.to('admin').emit('admin:test-ping', { n: 2 });
    expect(await emailPing).toEqual({ n: 2 });
  });

  test('restaurant room joins only for the owner', async () => {
    const restaurant = await seedRestaurant();
    const owner = await User.findById(restaurant.owner);
    const ownerSocket = connect(signAccessToken(owner));
    await waitFor(ownerSocket, 'connect');
    // Room joins happen in an async lookup after connect.
    await new Promise((resolve) => setTimeout(resolve, 500));
    const received = waitFor(ownerSocket, 'order:new');
    ioServer.to(`restaurant:${restaurant._id}`).emit('order:new', { orderId: 'x1' });
    expect((await received).orderId).toBe('x1');
  });
});
