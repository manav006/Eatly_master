import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from './db.js';
import { User } from '../src/modules/users/model.js';
import { validateProductionEnv } from '../src/config/productionEnv.js';
import { DEMO_EMAILS } from '../src/modules/auth/service.js';

const API = '/api/v1';
const originalDemoMode = process.env.DEMO_MODE;

beforeAll(async () => {
  await startTestDb();
  await User.init();
});
afterAll(stopTestDb);
beforeEach(clearTestDb);
afterEach(() => {
  if (originalDemoMode === undefined) delete process.env.DEMO_MODE;
  else process.env.DEMO_MODE = originalDemoMode;
});

async function seedDemoUsers() {
  // All seeded demo accounts are plain customers; owner/rider personas are
  // capabilities attached by the seed (restaurant/rider documents).
  await User.create([
    { email: DEMO_EMAILS.customer, name: 'Demo Customer', role: 'customer' },
    { email: DEMO_EMAILS['restaurant-owner'], name: 'Demo Owner', role: 'customer' },
    { email: DEMO_EMAILS.rider, name: 'Demo Rider', role: 'customer' },
  ]);
}

describe('DEMO_MODE one-click demo login', () => {
  test('is refused when DEMO_MODE is off', async () => {
    await seedDemoUsers();
    process.env.DEMO_MODE = 'false';

    const res = await request(app).post(`${API}/auth/demo-login`).send({ persona: 'customer' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('DEMO_NOT_ENABLED');

    const config = await request(app).get(`${API}/config`);
    expect(config.body.data.demoMode).toBe(false);
  });

  test('logs in each seeded demo role with tokens when DEMO_MODE is on', async () => {
    await seedDemoUsers();
    process.env.DEMO_MODE = 'true';

    const config = await request(app).get(`${API}/config`);
    expect(config.body.data.demoMode).toBe(true);

    for (const persona of ['customer', 'restaurant-owner', 'rider']) {
      const res = await request(app).post(`${API}/auth/demo-login`).send({ persona });
      expect(res.status).toBe(200);
      // Every demo account is a plain customer - never an admin.
      expect(res.body.data.user.role).toBe('customer');
      expect(res.body.data.user.capabilities.isAdmin).toBe(false);
      expect(res.body.data.user.email).toBe(DEMO_EMAILS[persona]);
      expect(res.body.data.accessToken).toEqual(expect.any(String));
      expect(res.body.data.refreshToken).toEqual(expect.any(String));
      expect(res.body.data.isNewUser).toBe(false);
    }
  });

  test('returns 404 when the demo account has not been seeded', async () => {
    process.env.DEMO_MODE = 'true';
    const res = await request(app).post(`${API}/auth/demo-login`).send({ persona: 'customer' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('DEMO_USER_NOT_FOUND');
  });

  test('validates the persona and has no admin persona', async () => {
    process.env.DEMO_MODE = 'true';
    const res = await request(app).post(`${API}/auth/demo-login`).send({ persona: 'superuser' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');

    const admin = await request(app).post(`${API}/auth/demo-login`).send({ persona: 'admin' });
    expect(admin.status).toBe(400);
    expect(admin.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('phone OTP flow is unaffected while demo mode is on', async () => {
    await seedDemoUsers();
    process.env.DEMO_MODE = 'true';
    process.env.PHONE_OTP_MODE = 'fixed';
    process.env.EMAIL_OTP_MODE = 'off';
    try {
      const requested = await request(app)
        .post(`${API}/auth/otp/request`)
        .send({ phone: '9000000002' });
      expect(requested.status).toBe(200);
      expect(requested.body.data.devOtp).toBe('123456');

      const verified = await request(app)
        .post(`${API}/auth/otp/verify`)
        .send({ phone: '9000000002', otp: '123456' });
      expect(verified.status).toBe(200);
      expect(verified.body.data.user.phone).toBe('+919000000002');
    } finally {
      process.env.PHONE_OTP_MODE = 'fixed';
      process.env.EMAIL_OTP_MODE = 'off';
    }
  });
});

describe('production config guard with DEMO_MODE', () => {
  const validProductionEnv = {
    NODE_ENV: 'production',
    MONGODB_URI: 'mongodb+srv://user:pass@cluster.eatly.mongodb.net/eatly',
    JWT_SECRET: 'a'.repeat(40),
    JWT_REFRESH_SECRET: 'b'.repeat(40),
    CLIENT_URL: 'https://eatly.in',
    SUPER_ADMIN_EMAIL: 'owner@eatly.in',
    CLOUDINARY_CLOUD_NAME: 'eatly',
    CLOUDINARY_API_KEY: 'key',
    CLOUDINARY_API_SECRET: 'secret',
  };

  test('allows a fixed phone OTP only in demo mode on the demo database', async () => {
    const demoUri = 'mongodb+srv://user:pass@cluster.eatly.mongodb.net/eatly_demo';

    const wrongDb = validateProductionEnv({
      ...validProductionEnv,
      MONGODB_URI: demoUri,
      PHONE_OTP_MODE: 'fixed',
      DEV_FIXED_OTP: '123456',
      DEMO_MODE: 'true',
      DEMO_DB_NAME: 'some_other_db',
    });
    expect(wrongDb.ok).toBe(false);
    expect(wrongDb.errors.join('\n')).toMatch(/PHONE_OTP_MODE/);
    expect(wrongDb.errors.join('\n')).toMatch(/DEV_FIXED_OTP/);

    const withoutDemo = validateProductionEnv({
      ...validProductionEnv,
      MONGODB_URI: demoUri,
      PHONE_OTP_MODE: 'fixed',
      DEV_FIXED_OTP: '123456',
      DEMO_DB_NAME: 'eatly_demo',
    });
    expect(withoutDemo.ok).toBe(false);
    expect(withoutDemo.errors.join('\n')).toMatch(/PHONE_OTP_MODE/);

    const withDemo = validateProductionEnv({
      ...validProductionEnv,
      MONGODB_URI: demoUri,
      PHONE_OTP_MODE: 'fixed',
      DEV_FIXED_OTP: '123456',
      DEMO_MODE: 'true',
      DEMO_DB_NAME: 'eatly_demo',
    });
    expect(withDemo).toEqual({ ok: true, errors: [] });
  });

  test('still requires the email mode keys in demo mode', async () => {
    const result = validateProductionEnv({
      ...validProductionEnv,
      PHONE_OTP_MODE: 'off',
      EMAIL_OTP_MODE: 'smtp',
      DEMO_MODE: 'true',
    });
    expect(result.ok).toBe(false);
    expect(result.errors.join('\n')).toMatch(/SMTP_HOST/);
  });
});
