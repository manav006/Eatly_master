import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import app from '../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from './db.js';
import { validateProductionEnv } from '../src/config/productionEnv.js';
import { assertNotProduction, assertNonProductionScript } from '../src/utils/devGuard.js';
import { sendMsg91Otp } from '../src/modules/auth/sms.service.js';
import { recordOtpRequest } from '../src/modules/auth/service.js';
import { createAdmin } from '../src/seed/createAdmin.js';
import { errorHandler } from '../src/middleware/error.js';
import { User } from '../src/modules/users/model.js';
import { makeCustomer, makeUser, tokenFor } from './helpers/phase4.js';

const API = '/api/v1';
const originalNodeEnv = process.env.NODE_ENV;

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

const validProductionEnv = {
  NODE_ENV: 'production',
  MONGODB_URI: 'mongodb+srv://user:pass@cluster.eatly.mongodb.net/eatly',
  JWT_SECRET: 'a'.repeat(40),
  JWT_REFRESH_SECRET: 'b'.repeat(40),
  CLIENT_URL: 'https://eatly.in',
  SUPER_ADMIN_EMAIL: 'owner@eatly.in',
  PHONE_OTP_MODE: 'sms',
  EMAIL_OTP_MODE: 'off',
  MSG91_AUTH_KEY: 'msg91-key',
  MSG91_TEMPLATE_ID: 'template-id',
  CLOUDINARY_CLOUD_NAME: 'eatly',
  CLOUDINARY_API_KEY: 'key',
  CLOUDINARY_API_SECRET: 'secret',
};

afterEach(() => {
  process.env.NODE_ENV = originalNodeEnv;
});

describe('production config guard', () => {
  test('accepts a complete production environment', () => {
    expect(validateProductionEnv(validProductionEnv)).toEqual({ ok: true, errors: [] });
  });

  test('refuses missing secrets', () => {
    const { ok, errors } = validateProductionEnv({ ...validProductionEnv, JWT_SECRET: undefined });
    expect(ok).toBe(false);
    expect(errors.join('\n')).toMatch(/JWT_SECRET/);
    expect(errors.join('\n')).toMatch(/MONGODB_URI|JWT_SECRET/);
  });

  test('refuses weak JWT secrets and identical secrets', () => {
    const weak = validateProductionEnv({ ...validProductionEnv, JWT_SECRET: 'short' });
    expect(weak.ok).toBe(false);
    expect(weak.errors.join('\n')).toMatch(/32 characters/);

    const same = validateProductionEnv({
      ...validProductionEnv,
      JWT_REFRESH_SECRET: validProductionEnv.JWT_SECRET,
    });
    expect(same.ok).toBe(false);
    expect(same.errors.join('\n')).toMatch(/must be different/);
  });

  test('refuses a localhost CLIENT_URL', () => {
    const { ok, errors } = validateProductionEnv({
      ...validProductionEnv,
      CLIENT_URL: 'http://localhost:5173',
    });
    expect(ok).toBe(false);
    expect(errors.join('\n')).toMatch(/localhost/);
  });

  test('refuses DEV_FIXED_OTP in production', () => {
    const { ok, errors } = validateProductionEnv({
      ...validProductionEnv,
      DEV_FIXED_OTP: '123456',
    });
    expect(ok).toBe(false);
    expect(errors.join('\n')).toMatch(/DEV_FIXED_OTP/);
  });

  test('refuses missing MONGODB_URI and missing MSG91 keys', () => {
    const { ok, errors } = validateProductionEnv({
      ...validProductionEnv,
      MONGODB_URI: '',
      MSG91_AUTH_KEY: '',
    });
    expect(ok).toBe(false);
    expect(errors.join('\n')).toMatch(/MONGODB_URI/);
    expect(errors.join('\n')).toMatch(/MSG91_AUTH_KEY/);
  });

  test('refuses a fixed phone OTP in production', () => {
    const { ok, errors } = validateProductionEnv({
      ...validProductionEnv,
      PHONE_OTP_MODE: 'fixed',
    });
    expect(ok).toBe(false);
    expect(errors.join('\n')).toMatch(/PHONE_OTP_MODE/);
  });

  test('refuses the email mode without SMTP settings and accepts it with them', () => {
    const missing = validateProductionEnv({
      ...validProductionEnv,
      PHONE_OTP_MODE: 'off',
      EMAIL_OTP_MODE: 'smtp',
    });
    expect(missing.ok).toBe(false);
    expect(missing.errors.join('\n')).toMatch(/SMTP_HOST/);

    const complete = validateProductionEnv({
      ...validProductionEnv,
      PHONE_OTP_MODE: 'off',
      EMAIL_OTP_MODE: 'smtp',
      MSG91_AUTH_KEY: '',
      MSG91_TEMPLATE_ID: '',
      SMTP_HOST: 'smtp.gmail.com',
      SMTP_PORT: '587',
      SMTP_USER: 'demo@eatly.in',
      SMTP_PASS: 'app-password',
      MAIL_FROM: 'Eatly <demo@eatly.in>',
    });
    expect(complete).toEqual({ ok: true, errors: [] });
  });
});

describe('dev and seed safety', () => {
  test('dev routes and seed scripts refuse production', () => {
    process.env.NODE_ENV = 'production';
    expect(() => assertNotProduction('The dev simulator')).toThrow(/only available in development/);
    expect(() => assertNonProductionScript('seed')).toThrow(/Refusing to run/);
  });

  test('the dev order route returns DEV_ONLY in production', async () => {
    const customer = await makeCustomer();
    process.env.NODE_ENV = 'production';
    const res = await request(app)
      .post(`${API}/dev/orders/64b000000000000000000000/advance`)
      .set({ Authorization: `Bearer ${customer.token}` });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('DEV_ONLY');
  });
});

describe('MSG91 provider (mocked fetch)', () => {
  const base = { phone: '+919700000020', otp: '654321', authKey: 'key', templateId: 'tpl' };

  test('sends the OTP successfully', async () => {
    const calls = [];
    const fetchImpl = async (url) => {
      calls.push(url);
      return { ok: true, status: 200, json: async () => ({ type: 'success' }) };
    };
    const result = await sendMsg91Otp({ ...base, senderId: 'ETLY', fetchImpl });
    expect(result).toEqual({ sent: true, provider: 'msg91' });
    expect(calls[0]).toContain('mobile=919700000020');
    expect(calls[0]).toContain('otp=654321');
    expect(calls[0]).toContain('sender=ETLY');
  });

  test('reports a provider failure', async () => {
    const fetchImpl = async () => ({ ok: false, status: 401, json: async () => ({}) });
    await expect(sendMsg91Otp({ ...base, fetchImpl })).rejects.toMatchObject({
      code: 'SMS_SEND_FAILED',
    });
  });

  test('reports a provider error body', async () => {
    const fetchImpl = async () => ({ ok: true, status: 200, json: async () => ({ type: 'error' }) });
    await expect(sendMsg91Otp({ ...base, fetchImpl })).rejects.toMatchObject({
      code: 'SMS_SEND_FAILED',
    });
  });

  test('reports a timeout', async () => {
    const hangingFetch = (url, options) =>
      new Promise((resolve, reject) => {
        options.signal.addEventListener('abort', () => {
          const error = new Error('aborted');
          error.name = 'AbortError';
          reject(error);
        });
      });
    await expect(
      sendMsg91Otp({ ...base, timeoutMs: 20, fetchImpl: hangingFetch })
    ).rejects.toMatchObject({ code: 'SMS_TIMEOUT' });
  });
});

describe('OTP request limits', () => {
  test('limits per phone', async () => {
    const phone = '+919700000030';
    for (let i = 0; i < 3; i += 1) {
      await recordOtpRequest(phone, '10.0.0.1', { identifierLimit: 3, ipLimit: 100, cooldownMs: 0 });
    }
    await expect(
      recordOtpRequest(phone, '10.0.0.1', { identifierLimit: 3, ipLimit: 100, cooldownMs: 0 })
    ).rejects.toMatchObject({ statusCode: 429, code: 'OTP_RATE_LIMITED' });
  });

  test('limits per IP across different phones', async () => {
    for (let i = 0; i < 2; i += 1) {
      await recordOtpRequest(`+91970000004${i}`, '10.0.0.2', {
        identifierLimit: 100,
        ipLimit: 2,
        cooldownMs: 0,
      });
    }
    await expect(
      recordOtpRequest('+919700000049', '10.0.0.2', {
        identifierLimit: 100,
        ipLimit: 2,
        cooldownMs: 0,
      })
    ).rejects.toMatchObject({ statusCode: 429, code: 'OTP_RATE_LIMITED' });
  });

  test('the OTP endpoint enforces the 60 second resend cooldown', async () => {
    const first = await request(app).post(`${API}/auth/otp/request`).send({ phone: '9700000055' });
    expect(first.status).toBe(200);
    const second = await request(app).post(`${API}/auth/otp/request`).send({ phone: '9700000055' });
    expect(second.status).toBe(429);
    expect(second.body.error.code).toBe('OTP_RESEND_COOLDOWN');
  });
});

describe('create-admin script', () => {
  test('creates an admin and is safe to repeat', async () => {
    const first = await createAdmin('+919700000060');
    expect(first.created).toBe(true);
    expect(first.message).toMatch(/Created a new admin/);

    const second = await createAdmin('9700000060');
    expect(second.created).toBe(false);
    expect(second.message).toMatch(/already an admin/);
  });

  test('promotes an existing customer', async () => {
    const customer = await makeCustomer();
    const result = await createAdmin(customer.user.phone);
    expect(result.promoted).toBe(true);

    const updated = await User.findById(customer.user._id);
    expect(updated.role).toBe('admin');
  });

  test('rejects an invalid phone', async () => {
    await expect(createAdmin('123')).rejects.toThrow(/valid Indian mobile/);
  });
});

describe('terms acceptance and account deletion request', () => {
  test('records the accepted terms version', async () => {
    const customer = await makeCustomer();
    const res = await request(app)
      .post(`${API}/users/me/accept-terms`)
      .set({ Authorization: `Bearer ${customer.token}` })
      .send({ version: '2026-12-07' });

    expect(res.status).toBe(200);
    expect(res.body.data.acceptedTermsVersion).toBe('2026-12-07');

    const user = await User.findById(customer.user._id);
    expect(user.acceptedTermsAt).toBeInstanceOf(Date);
  });

  test('records a deletion request and shows it to admins', async () => {
    const customer = await makeCustomer();
    const res = await request(app)
      .post(`${API}/users/me/delete-request`)
      .set({ Authorization: `Bearer ${customer.token}` })
      .send({ reason: 'I no longer use Eatly' });

    expect(res.status).toBe(200);
    expect(res.body.data.requestedAt).toBeTruthy();

    const admin = await makeUser('admin');
    const list = await request(app)
      .get(`${API}/admin/account-deletions`)
      .set({ Authorization: `Bearer ${tokenFor(admin)}` });
    expect(list.status).toBe(200);
    expect(list.body.data.some((entry) => entry.phone === customer.user.phone)).toBe(true);

    const customerTrying = await request(app)
      .get(`${API}/admin/account-deletions`)
      .set({ Authorization: `Bearer ${customer.token}` });
    expect(customerTrying.status).toBe(403);
  });
});

describe('error responses', () => {
  function brokenApp() {
    const mini = express();
    mini.get('/boom', (req, res, next) => next(new Error('secret database detail')));
    mini.use(errorHandler);
    return mini;
  }

  test('hide internal messages and stack traces in production', async () => {
    process.env.NODE_ENV = 'production';
    const res = await request(brokenApp()).get('/boom');
    expect(res.status).toBe(500);
    expect(res.body.error.message).toBe('Something went wrong');
    expect(res.body.error.code).toBe('INTERNAL_SERVER_ERROR');
    expect(JSON.stringify(res.body)).not.toContain('secret database detail');
    expect(res.body.error.stack).toBeUndefined();
  });

  test('show the message in development', async () => {
    process.env.NODE_ENV = 'development';
    const res = await request(brokenApp()).get('/boom');
    expect(res.status).toBe(500);
    expect(res.body.error.message).toBe('secret database detail');
  });
});

