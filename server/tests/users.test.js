import { beforeAll, afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../src/app.js';
import { startTestDb, clearTestDb, stopTestDb } from './db.js';
import { User } from '../src/modules/users/model.js';
import { signAccessToken } from '../src/utils/token.js';

let token;
let user;

beforeAll(async () => {
  await startTestDb();
});

afterAll(async () => {
  await stopTestDb();
});

beforeEach(async () => {
  await clearTestDb();
  user = await User.create({ phone: '+919000000002', name: 'Asha', role: 'customer' });
  token = signAccessToken(user);
});

describe('Users - profile', () => {
  test('GET /users/me requires a token', async () => {
    const res = await request(app).get('/api/v1/users/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AUTH_REQUIRED');
  });

  test('GET /users/me returns the current user', async () => {
    const res = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.phone).toBe('+919000000002');
    expect(res.body.data.role).toBe('customer');
  });

  test('PATCH /users/me updates name/avatar but never identifiers', async () => {
    const res = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Asha Patel', avatarUrl: 'https://example.com/a.png', email: 'asha@eatly.test' });

    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Asha Patel');
    expect(res.body.data.avatarUrl).toBe('https://example.com/a.png');
    // Email can only be added through the OTP-verified identifier flow.
    expect(res.body.data.email).toBe('');
  });
});

describe('Users - address CRUD', () => {
  const baseAddress = {
    line1: '12 MG Road',
    city: 'Ahmedabad',
    pincode: '380001',
    location: { coordinates: [72.5714, 23.0225] },
    label: 'Home',
  };

  test('creates, lists, updates and deletes addresses', async () => {
    const create = await request(app)
      .post('/api/v1/users/me/addresses')
      .set('Authorization', `Bearer ${token}`)
      .send(baseAddress);

    expect(create.status).toBe(201);
    expect(create.body.data).toHaveLength(1);
    expect(create.body.data[0].isDefault).toBe(true);
    expect(create.body.data[0].location.coordinates).toEqual([72.5714, 23.0225]);

    const addressId = create.body.data[0]._id;

    const list = await request(app)
      .get('/api/v1/users/me/addresses')
      .set('Authorization', `Bearer ${token}`);
    expect(list.body.data).toHaveLength(1);

    const addSecond = await request(app)
      .post('/api/v1/users/me/addresses')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...baseAddress, line1: '5 Ring Road', isDefault: true });

    expect(addSecond.body.data).toHaveLength(2);
    const defaults = addSecond.body.data.filter((item) => item.isDefault);
    expect(defaults).toHaveLength(1);
    expect(defaults[0].line1).toBe('5 Ring Road');

    const update = await request(app)
      .patch(`/api/v1/users/me/addresses/${addressId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ label: 'Work' });
    expect(update.status).toBe(200);
    expect(update.body.data.find((item) => item._id === addressId).label).toBe('Work');

    const remove = await request(app)
      .delete(`/api/v1/users/me/addresses/${addressId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(remove.status).toBe(200);
    expect(remove.body.data).toHaveLength(1);
  });

  test('rejects an address with invalid coordinates', async () => {
    const res = await request(app)
      .post('/api/v1/users/me/addresses')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...baseAddress, location: { coordinates: [200, 100] } });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
