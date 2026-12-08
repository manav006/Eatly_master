import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from './db.js';
import { Otp, OtpRequest } from '../src/modules/auth/model.js';
import { User } from '../src/modules/users/model.js';
import { setMailTransport } from '../src/services/mail.service.js';
import { recordOtpRequest } from '../src/modules/auth/service.js';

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

beforeAll(async () => {
  await startTestDb();
  await User.init();
});
afterAll(stopTestDb);
beforeEach(async () => {
  await clearTestDb();
  process.env.EMAIL_OTP_MODE = 'smtp';
  process.env.PHONE_OTP_MODE = 'off';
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

describe('email OTP', () => {
  test('stores a hashed, expiring OTP and creates the user on first verify', async () => {
    const requested = await request(app)
      .post(`${API}/auth/otp/request`)
      .send({ email: ' New.User@Example.COM ' });

    expect(requested.status).toBe(200);
    expect(requested.body.data.email).toBe('new.user@example.com');
    expect(requested.body.data.channel).toBe('email');
    const otp = requested.body.data.devOtp;
    expect(otp).toMatch(/^\d{6}$/);

    const record = await Otp.findOne({ identifier: 'email:new.user@example.com' });
    expect(record).toBeTruthy();
    expect(record.otpHash).not.toBe(otp);
    expect(record.attempts).toBe(0);
    const minutes = (record.expiresAt.getTime() - Date.now()) / 60000;
    expect(minutes).toBeGreaterThan(4);
    expect(minutes).toBeLessThanOrEqual(5);

    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe('new.user@example.com');
    expect(sent[0].text).toContain(otp);
    expect(sent[0].text).toMatch(/5 minutes/);
    expect(sent[0].text).toMatch(/spam folder/i);
    expect(sent[0].html).toContain('Eatly');

    const verified = await request(app)
      .post(`${API}/auth/otp/verify`)
      .send({ email: 'new.user@example.com', otp });
    expect(verified.status).toBe(200);
    expect(verified.body.data.isNewUser).toBe(true);
    expect(verified.body.data.accessToken).toEqual(expect.any(String));

    const user = await User.findOne({ email: 'new.user@example.com' });
    expect(user).toBeTruthy();
    expect(user.phone).toBeUndefined();
  });

  test('locks the OTP after five wrong attempts', async () => {
    const requested = await request(app)
      .post(`${API}/auth/otp/request`)
      .send({ email: 'attempts@example.com' });
    const otp = requested.body.data.devOtp;

    for (let i = 0; i < 5; i += 1) {
      const wrong = await request(app)
        .post(`${API}/auth/otp/verify`)
        .send({ email: 'attempts@example.com', otp: '000000' });
      expect(wrong.status).toBe(400);
      expect(wrong.body.error.code).toBe('INVALID_OTP');
    }

    const correctAfterLock = await request(app)
      .post(`${API}/auth/otp/verify`)
      .send({ email: 'attempts@example.com', otp });
    expect(correctAfterLock.status).toBe(429);
    expect(correctAfterLock.body.error.code).toBe('OTP_TOO_MANY_ATTEMPTS');
  });

  test('enforces per-email and per-IP limits', async () => {
    const identifier = 'email:limits@example.com';
    for (let i = 0; i < 2; i += 1) {
      await recordOtpRequest(identifier, '10.1.0.1', {
        identifierLimit: 2,
        ipLimit: 100,
        cooldownMs: 0,
      });
    }
    await expect(
      recordOtpRequest(identifier, '10.1.0.1', {
        identifierLimit: 2,
        ipLimit: 100,
        cooldownMs: 0,
      })
    ).rejects.toMatchObject({ statusCode: 429, code: 'OTP_RATE_LIMITED' });

    for (let i = 0; i < 2; i += 1) {
      await recordOtpRequest(`email:ip${i}@example.com`, '10.1.0.2', {
        identifierLimit: 100,
        ipLimit: 2,
        cooldownMs: 0,
      });
    }
    await expect(
      recordOtpRequest('email:ip9@example.com', '10.1.0.2', {
        identifierLimit: 100,
        ipLimit: 2,
        cooldownMs: 0,
      })
    ).rejects.toMatchObject({ statusCode: 429, code: 'OTP_RATE_LIMITED' });
  });

  test('enforces the 60 second resend cooldown', async () => {
    const first = await request(app)
      .post(`${API}/auth/otp/request`)
      .send({ email: 'cooldown@example.com' });
    expect(first.status).toBe(200);

    const second = await request(app)
      .post(`${API}/auth/otp/request`)
      .send({ email: 'cooldown@example.com' });
    expect(second.status).toBe(429);
    expect(second.body.error.code).toBe('OTP_RESEND_COOLDOWN');
    expect(second.body.error.message).toMatch(/\d+ seconds/);

    expect(await OtpRequest.countDocuments({ identifier: 'email:cooldown@example.com' })).toBe(1);
  });

  test('does not reveal whether the account exists', async () => {
    await User.create({ email: 'exists@example.com', name: 'Exists' });

    const existing = await request(app)
      .post(`${API}/auth/otp/request`)
      .send({ email: 'exists@example.com' });
    const missing = await request(app)
      .post(`${API}/auth/otp/request`)
      .send({ email: 'missing@example.com' });

    expect(existing.status).toBe(missing.status);
    expect(Object.keys(existing.body.data).sort()).toEqual(Object.keys(missing.body.data).sort());
    expect(existing.body.data.isNewUser).toBeUndefined();
    expect(existing.body.data.exists).toBeUndefined();
    expect(missing.body.data.exists).toBeUndefined();
  });

  test('rejects a duplicate email and requires at least one identifier', async () => {
    await User.create({ email: 'taken@example.com', name: 'First' });
    await expect(User.create({ email: 'TAKEN@example.com', name: 'Second' })).rejects.toMatchObject({
      code: 11000,
    });

    const customer = await request(app)
      .post(`${API}/auth/otp/request`)
      .send({ email: 'other@example.com' });
    const login = await request(app)
      .post(`${API}/auth/otp/verify`)
      .send({ email: 'other@example.com', otp: customer.body.data.devOtp });

    // Adding an email needs its OTP verified, and a taken email is rejected.
    const addRequest = await request(app)
      .post(`${API}/users/me/identifiers/otp/request`)
      .set({ Authorization: `Bearer ${login.body.data.accessToken}` })
      .send({ email: 'taken@example.com' });
    expect(addRequest.status).toBe(200);

    const inUse = await request(app)
      .post(`${API}/users/me/identifiers/otp/verify`)
      .set({ Authorization: `Bearer ${login.body.data.accessToken}` })
      .send({ email: 'taken@example.com', otp: addRequest.body.data.devOtp });
    expect(inUse.status).toBe(409);
    expect(inUse.body.error.code).toBe('EMAIL_IN_USE');

    await expect(new User({ name: 'No contact' }).validate()).rejects.toThrow(
      /phone number or an email/
    );
  });

  test('returns a safe error when SMTP fails', async () => {
    setMailTransport({
      sendMail: async () => {
        throw new Error('550 mailbox unavailable - server detail');
      },
    });

    const res = await request(app)
      .post(`${API}/auth/otp/request`)
      .send({ email: 'smtp-fail@example.com' });
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('EMAIL_SEND_FAILED');
    // Check the error fields only: meta.requestId is a random UUID that can
    // contain "550" by chance and must not flake this assertion.
    expect(`${res.body.error.code} ${res.body.error.message}`).not.toMatch(
      /550|mailbox|server detail/
    );
  });

  test('accepts exactly one identifier', async () => {
    const both = await request(app)
      .post(`${API}/auth/otp/request`)
      .send({ email: 'both@example.com', phone: '9000000002' });
    expect(both.status).toBe(400);
    expect(both.body.error.code).toBe('VALIDATION_ERROR');

    const neither = await request(app).post(`${API}/auth/otp/request`).send({});
    expect(neither.status).toBe(400);
  });

  test('existing phone login still works with the fixed phone mode', async () => {
    process.env.PHONE_OTP_MODE = 'fixed';
    process.env.EMAIL_OTP_MODE = 'off';
    const requested = await request(app)
      .post(`${API}/auth/otp/request`)
      .send({ phone: '9000000002' });
    expect(requested.status).toBe(200);
    expect(requested.body.data.channel).toBe('fixed');
    expect(requested.body.data.devOtp).toBe('123456');

    const verified = await request(app)
      .post(`${API}/auth/otp/verify`)
      .send({ phone: '9000000002', otp: '123456' });
    expect(verified.status).toBe(200);
    expect(verified.body.data.user.phone).toBe('+919000000002');
  });

  test('the public config reports the enabled login modes', async () => {
    const res = await request(app).get(`${API}/config`);
    expect(res.status).toBe(200);
    expect(res.body.data.phoneOtpMode).toBe('off');
    expect(res.body.data.emailOtpMode).toBe('smtp');
    expect(res.body.data.emailLoginEnabled).toBe(true);
    expect(res.body.data.phoneLoginEnabled).toBe(false);
    expect(res.body.data.demoMode).toBe(false);
    expect(res.body.data.demoOtp).toBeNull();
    expect(res.body.data.otpChannel).toBeUndefined();
  });
});
