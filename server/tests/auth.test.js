import { beforeAll, afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../src/app.js';
import { startTestDb, clearTestDb, stopTestDb } from './db.js';
import { User } from '../src/modules/users/model.js';

beforeAll(async () => {
  await startTestDb();
});

afterAll(async () => {
  await stopTestDb();
});

beforeEach(async () => {
  await clearTestDb();
});

describe('Auth - OTP request', () => {
  test('returns a dev OTP and normalizes the phone number', async () => {
    const res = await request(app).post('/api/v1/auth/otp/request').send({ phone: '9000000002' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.devOtp).toBe('123456');
    expect(res.body.data.phone).toBe('+919000000002');
  });

  test('rejects an invalid phone number', async () => {
    const res = await request(app).post('/api/v1/auth/otp/request').send({ phone: '12345' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('Auth - OTP verify', () => {
  test('creates a new user and returns tokens for a correct OTP', async () => {
    await request(app).post('/api/v1/auth/otp/request').send({ phone: '9000000002' });

    const res = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ phone: '9000000002', otp: '123456' });

    expect(res.status).toBe(200);
    expect(res.body.data.isNewUser).toBe(true);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(res.body.data.refreshToken).toEqual(expect.any(String));

    const user = await User.findOne({ phone: '+919000000002' });
    expect(user).toBeTruthy();
    expect(user.role).toBe('customer');
  });

  test('rejects a wrong OTP', async () => {
    await request(app).post('/api/v1/auth/otp/request').send({ phone: '9000000002' });

    const res = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ phone: '9000000002', otp: '000000' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_OTP');
  });
});

describe('Auth - refresh and logout', () => {
  async function getTokens(phone = '9000000002') {
    await request(app).post('/api/v1/auth/otp/request').send({ phone });
    const res = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ phone, otp: '123456' });
    return res.body.data;
  }

  test('rotates the refresh token and invalidates the old one', async () => {
    const { refreshToken } = await getTokens();

    const rotated = await request(app).post('/api/v1/auth/refresh').send({ refreshToken });
    expect(rotated.status).toBe(200);
    expect(rotated.body.data.refreshToken).not.toBe(refreshToken);

    const reuse = await request(app).post('/api/v1/auth/refresh').send({ refreshToken });
    expect(reuse.status).toBe(401);
    expect(reuse.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });

  test('logout revokes the refresh token', async () => {
    const { refreshToken } = await getTokens();

    const logout = await request(app).post('/api/v1/auth/logout').send({ refreshToken });
    expect(logout.status).toBe(200);

    const after = await request(app).post('/api/v1/auth/refresh').send({ refreshToken });
    expect(after.status).toBe(401);
  });
});
