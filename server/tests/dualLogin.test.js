import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from './db.js';
import { OtpRequest } from '../src/modules/auth/model.js';
import { User } from '../src/modules/users/model.js';
import { setMailTransport } from '../src/services/mail.service.js';
import { validateOtpModeConfig } from '../src/config/productionEnv.js';
import { signAccessToken } from '../src/utils/token.js';
import { RiderProfile } from '../src/modules/delivery/model.js';
import { seedRestaurant } from './helpers/phase4.js';

const API = '/api/v1';
const originalPhoneMode = process.env.PHONE_OTP_MODE;
const originalEmailMode = process.env.EMAIL_OTP_MODE;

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
  sent.length = 0;
  setMailTransport(fakeTransport);
});
afterEach(() => {
  if (originalPhoneMode === undefined) delete process.env.PHONE_OTP_MODE;
  else process.env.PHONE_OTP_MODE = originalPhoneMode;
  if (originalEmailMode === undefined) delete process.env.EMAIL_OTP_MODE;
  else process.env.EMAIL_OTP_MODE = originalEmailMode;
  setMailTransport(null);
});

async function loginByPhone(phone = '9000000002') {
  const requested = await request(app).post(`${API}/auth/otp/request`).send({ phone });
  expect(requested.status).toBe(200);
  const verified = await request(app)
    .post(`${API}/auth/otp/verify`)
    .send({ phone, otp: requested.body.data.devOtp });
  expect(verified.status).toBe(200);
  return verified.body.data;
}

async function loginByEmail(email) {
  const requested = await request(app).post(`${API}/auth/otp/request`).send({ email });
  expect(requested.status).toBe(200);
  expect(requested.body.data.devOtp).toBeUndefined();
  const verified = await request(app)
    .post(`${API}/auth/otp/verify`)
    .send({ email, otp: lastEmailOtp(email) });
  expect(verified.status).toBe(200);
  return verified.body.data;
}

describe('dual login modes', () => {
  test('phone login works in fixed mode and email login works in smtp mode', async () => {
    const byPhone = await loginByPhone();
    expect(byPhone.user.phone).toBe('+919000000002');
    expect(byPhone.user.role).toBe('customer');

    const byEmail = await loginByEmail('dual@example.com');
    expect(byEmail.user.email).toBe('dual@example.com');
    expect(byEmail.user.phone || '').toBe('');
    expect(sent.some((m) => m.to === 'dual@example.com')).toBe(true);
  });

  test('a disabled mode is rejected by the server', async () => {
    process.env.PHONE_OTP_MODE = 'off';
    const phone = await request(app)
      .post(`${API}/auth/otp/request`)
      .send({ phone: '9000000002' });
    expect(phone.status).toBe(400);
    expect(phone.body.error.code).toBe('PHONE_LOGIN_NOT_ENABLED');

    process.env.PHONE_OTP_MODE = 'fixed';
    process.env.EMAIL_OTP_MODE = 'off';
    const email = await request(app)
      .post(`${API}/auth/otp/request`)
      .send({ email: 'off@example.com' });
    expect(email.status).toBe(400);
    expect(email.body.error.code).toBe('EMAIL_LOGIN_NOT_ENABLED');
  });

  test('public config shows only safe mode values', async () => {
    process.env.SMTP_PASS = 'super-secret-smtp-pass';
    const res = await request(app).get(`${API}/config`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      phoneOtpMode: 'fixed',
      emailOtpMode: 'smtp',
      phoneLoginEnabled: true,
      emailLoginEnabled: true,
      demoOtp: '123456',
    });
    const raw = JSON.stringify(res.body);
    expect(raw).not.toContain('super-secret-smtp-pass');
    expect(raw).not.toContain('test-access-secret');
    expect(raw).not.toContain('msg91');

    process.env.PHONE_OTP_MODE = 'sms';
    const smsMode = await request(app).get(`${API}/config`);
    expect(smsMode.body.data.demoOtp).toBeNull();
    delete process.env.SMTP_PASS;
  });

  test('a leftover OTP_CHANNEL gets a clear config error', async () => {
    const { ok, errors } = validateOtpModeConfig({
      OTP_CHANNEL: 'email',
      PHONE_OTP_MODE: 'fixed',
      EMAIL_OTP_MODE: 'off',
    });
    expect(ok).toBe(false);
    expect(errors.join('\n')).toMatch(/OTP_CHANNEL is no longer supported/);
    expect(errors.join('\n')).toMatch(/PHONE_OTP_MODE/);
  });
});

describe('adding identifiers to a profile (OTP-verified)', () => {
  test('a phone user can add an email and then log in with either', async () => {
    const session = await loginByPhone('9000000010');
    const headers = { Authorization: `Bearer ${session.accessToken}` };

    const requested = await request(app)
      .post(`${API}/users/me/identifiers/otp/request`)
      .set(headers)
      .send({ email: 'both-ways@example.com' });
    expect(requested.status).toBe(200);
    expect(sent.some((m) => m.to === 'both-ways@example.com')).toBe(true);

    const added = await request(app)
      .post(`${API}/users/me/identifiers/otp/verify`)
      .set(headers)
      .send({ email: 'both-ways@example.com', otp: lastEmailOtp('both-ways@example.com') });
    expect(added.status).toBe(200);
    expect(String(added.body.data.id)).toBe(String(session.user.id));
    expect(added.body.data.email).toBe('both-ways@example.com');
    expect(added.body.data.phone).toBe('+919000000010');

    // The 60s resend cooldown is proven in emailAuth tests; clear it here so
    // the follow-on email login is not blocked by the identifier request.
    await OtpRequest.deleteMany({ identifier: 'email:both-ways@example.com' });
    const byEmail = await loginByEmail('both-ways@example.com');
    expect(String(byEmail.user.id)).toBe(String(session.user.id));
  });

  test('a wrong OTP does not save the identifier', async () => {
    const session = await loginByPhone('9000000011');
    const headers = { Authorization: `Bearer ${session.accessToken}` };

    await request(app)
      .post(`${API}/users/me/identifiers/otp/request`)
      .set(headers)
      .send({ email: 'wrong-otp@example.com' });

    const wrong = await request(app)
      .post(`${API}/users/me/identifiers/otp/verify`)
      .set(headers)
      .send({ email: 'wrong-otp@example.com', otp: '000000' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.code).toBe('INVALID_OTP');

    const user = await User.findById(session.user.id);
    expect(user.email).toBeUndefined();
  });

  test('an email user can add a phone number', async () => {
    const session = await loginByEmail('phone-later@example.com');
    const headers = { Authorization: `Bearer ${session.accessToken}` };

    const requested = await request(app)
      .post(`${API}/users/me/identifiers/otp/request`)
      .set(headers)
      .send({ phone: '9000000012' });
    expect(requested.status).toBe(200);
    expect(requested.body.data.devOtp).toBe('123456');

    const added = await request(app)
      .post(`${API}/users/me/identifiers/otp/verify`)
      .set(headers)
      .send({ phone: '9000000012', otp: '123456' });
    expect(added.status).toBe(200);
    expect(added.body.data.phone).toBe('+919000000012');
    expect(added.body.data.email).toBe('phone-later@example.com');
  });
});

describe('become a partner (customer entry points, API side)', () => {
  test('a customer can register a restaurant and sees pending status', async () => {
    const customer = await User.create({ phone: '+919000000020', name: 'Future Owner' });
    const token = signAccessToken(customer);

    const res = await request(app)
      .post(`${API}/restaurant-portal/register`)
      .set({ Authorization: `Bearer ${token}` })
      .send({
        name: 'New Demo Kitchen',
        address: { line1: '1 Demo Street', city: 'Vadodara', pincode: '391001' },
        location: [73.36, 22.3],
        cuisines: 'North Indian',
        costForTwo: 40000,
      });
    expect(res.status).toBe(201);
    expect(res.body.data.restaurant.status).toBe('pending');

    const upgraded = await User.findById(customer._id);
    // Registration never changes the platform role - it stays a customer.
    expect(upgraded.role).toBe('customer');

    const mine = await request(app)
      .get(`${API}/restaurant-portal/me`)
      .set({ Authorization: `Bearer ${token}` });
    expect(mine.status).toBe(200);
    expect(mine.body.data.status).toBe('pending');
  });

  test('a customer reaches rider registration (me is 404, register creates pending profile)', async () => {
    const customer = await User.create({ phone: '+919000000021', name: 'Future Rider' });
    const token = signAccessToken(customer);
    const headers = { Authorization: `Bearer ${token}` };

    const before = await request(app).get(`${API}/rider/me`).set(headers);
    expect(before.status).toBe(404);

    const res = await request(app)
      .post(`${API}/rider/register`)
      .set(headers)
      .send({ vehicleType: 'bike', vehicleNo: 'GJ06AB9999', licenseNo: 'GJ0620209999' });
    expect([200, 201]).toContain(res.status);

    const after = await request(app).get(`${API}/rider/me`).set(headers);
    expect(after.status).toBe(200);
    expect(after.body.data.kycStatus).toBe('pending');

    const upgraded = await User.findById(customer._id);
    expect(upgraded.role).toBe('customer');
  });

  test('login returns capabilities used for area redirects', async () => {
    const riderUser = await User.create({ email: 'the-rider@example.com', name: 'Rae Rider' });
    await RiderProfile.create({
      user: riderUser._id,
      vehicleType: 'bike',
      vehicleNo: 'GJ06ZZ0002',
      licenseNo: 'GJ0620202222',
    });
    const session = await loginByEmail('the-rider@example.com');
    expect(session.user.role).toBe('customer');
    expect(session.user.capabilities.rider).toBeTruthy();
    expect(session.user.areas).toEqual(expect.arrayContaining(['customer', 'rider']));
  });
});

describe('account capabilities (areas + customer-area access)', () => {
  test('a rider account can use the customer area and reports its areas', async () => {
    const rider = await User.create({
      phone: '+919000000030',
      name: 'Switching Rider',
    });
    await RiderProfile.create({
      user: rider._id,
      vehicleType: 'bike',
      vehicleNo: 'GJ06ZZ0001',
      licenseNo: 'GJ0620201111',
    });
    const headers = { Authorization: `Bearer ${signAccessToken(rider)}` };

    const cart = await request(app).get(`${API}/cart`).set(headers);
    expect(cart.status).toBe(200);

    const me = await request(app).get(`${API}/users/me`).set(headers);
    expect(me.body.data.areas).toEqual(expect.arrayContaining(['customer', 'rider']));
  });

  test('a restaurant owner can use the customer area and reports its areas', async () => {
    const restaurant = await seedRestaurant();
    const owner = await User.findById(restaurant.owner);
    const headers = { Authorization: `Bearer ${signAccessToken(owner)}` };

    const cart = await request(app).get(`${API}/cart`).set(headers);
    expect(cart.status).toBe(200);

    const me = await request(app).get(`${API}/users/me`).set(headers);
    expect(me.body.data.areas).toEqual(expect.arrayContaining(['customer', 'restaurant']));
  });

  test('a plain customer reports only the customer area; admins are customers too', async () => {
    const customer = await User.create({ phone: '+919000000031', name: 'Plain Customer' });
    const me = await request(app)
      .get(`${API}/users/me`)
      .set({ Authorization: `Bearer ${signAccessToken(customer)}` });
    expect(me.body.data.areas).toEqual(['customer']);

    const admin = await User.create({ phone: '+919000000032', name: 'Boss', role: 'admin' });
    const headers = { Authorization: `Bearer ${signAccessToken(admin)}` };
    // Customer routes accept any active account (requireAuth).
    const cart = await request(app).get(`${API}/cart`).set(headers);
    expect(cart.status).toBe(200);
    const adminMe = await request(app).get(`${API}/users/me`).set(headers);
    expect(adminMe.body.data.areas).toEqual(['customer', 'admin']);
  });
});
