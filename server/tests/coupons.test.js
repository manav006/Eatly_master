import request from 'supertest';
import app from '../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from './db.js';
import { Coupon } from '../src/modules/coupons/model.js';
import { Order } from '../src/modules/orders/model.js';
import { computeDiscount } from '../src/modules/coupons/service.js';
import { makeCustomer, makeUser, tokenFor, seedRestaurant, seedMenuItem } from './helpers/phase4.js';

const API = '/api/v1';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

async function setupCart({ price = 15000, quantity = 1, restaurant: restaurantSpec } = {}) {
  const customer = await makeCustomer();
  const restaurant = await seedRestaurant(restaurantSpec);
  const item = await seedMenuItem(restaurant, { price });
  await request(app)
    .post(`${API}/cart/items`)
    .set(auth(customer.token))
    .send({
      restaurantId: String(restaurant._id),
      menuItemId: String(item._id),
      quantity,
    });
  return { ...customer, restaurant, item };
}

async function makeCoupon(overrides = {}) {
  return Coupon.create({
    code: 'TESTCODE',
    type: 'percent',
    value: 10,
    maxDiscount: 5000,
    minOrder: 0,
    validFrom: new Date(Date.now() - 1000),
    validTo: new Date(Date.now() + 1000 * 60 * 60 * 24),
    usageLimit: 0,
    perUserLimit: 0,
    restaurant: null,
    isActive: true,
    ...overrides,
  });
}

describe('computeDiscount rules', () => {
  test('percent discount is capped by maxDiscount', () => {
    const coupon = { type: 'percent', value: 50, maxDiscount: 4000 };
    expect(computeDiscount(coupon, 50000)).toBe(4000);
    expect(computeDiscount(coupon, 5000)).toBe(2500);
  });

  test('flat discount never exceeds the subtotal', () => {
    expect(computeDiscount({ type: 'flat', value: 9000 }, 5000)).toBe(5000);
    expect(computeDiscount({ type: 'flat', value: 1000 }, 5000)).toBe(1000);
  });

  test('percent rounds to the nearest paisa', () => {
    expect(computeDiscount({ type: 'percent', value: 10, maxDiscount: null }, 15001)).toBe(1500);
  });
});

describe('POST /coupons/validate', () => {
  test('requires auth and a non-empty cart', async () => {
    const noAuth = await request(app).post(`${API}/coupons/validate`).send({ code: 'X10' });
    expect(noAuth.status).toBe(401);

    const customer = await makeCustomer();
    const noCart = await request(app)
      .post(`${API}/coupons/validate`)
      .set(auth(customer.token))
      .send({ code: 'X10' });
    expect(noCart.status).toBe(400);
    expect(noCart.body.error.code).toBe('CART_EMPTY');
  });

  test('valid percent coupon returns the discount', async () => {
    const { token } = await setupCart({ price: 20000 });
    await makeCoupon({ code: 'WELCOME', value: 10, maxDiscount: 9000 });

    const res = await request(app)
      .post(`${API}/coupons/validate`)
      .set(auth(token))
      .send({ code: 'welcome' });
    expect(res.status).toBe(200);
    expect(res.body.data.code).toBe('WELCOME');
    expect(res.body.data.discount).toBe(2000);
  });

  test('unknown, inactive and expired coupons are rejected', async () => {
    const { token } = await setupCart();

    const unknown = await request(app)
      .post(`${API}/coupons/validate`)
      .set(auth(token))
      .send({ code: 'NOPE' });
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('COUPON_NOT_FOUND');

    await makeCoupon({ code: 'OFF', isActive: false });
    const inactive = await request(app)
      .post(`${API}/coupons/validate`)
      .set(auth(token))
      .send({ code: 'OFF' });
    expect(inactive.status).toBe(400);
    expect(inactive.body.error.code).toBe('COUPON_INACTIVE');

    await makeCoupon({ code: 'OLD', validTo: new Date(Date.now() - 1000) });
    const expired = await request(app)
      .post(`${API}/coupons/validate`)
      .set(auth(token))
      .send({ code: 'OLD' });
    expect(expired.status).toBe(400);
    expect(expired.body.error.code).toBe('COUPON_EXPIRED');
  });

  test('minOrder, restaurant scope and usage limits are enforced', async () => {
    const { token, restaurant } = await setupCart({ price: 15000 });

    await makeCoupon({ code: 'BIG', minOrder: 50000 });
    const minOrder = await request(app)
      .post(`${API}/coupons/validate`)
      .set(auth(token))
      .send({ code: 'BIG' });
    expect(minOrder.status).toBe(400);
    expect(minOrder.body.error.code).toBe('COUPON_MIN_ORDER');

    const other = await seedRestaurant();
    await makeCoupon({ code: 'ONLYOTHER', restaurant: other._id });
    const wrongPlace = await request(app)
      .post(`${API}/coupons/validate`)
      .set(auth(token))
      .send({ code: 'ONLYOTHER' });
    expect(wrongPlace.status).toBe(400);
    expect(wrongPlace.body.error.code).toBe('COUPON_RESTAURANT');

    await makeCoupon({ code: 'LIMITED', usageLimit: 1 });
    const owner = await makeUser('customer');
    await Order.create({
      orderNo: 'EATLY-TAKEN-1',
      customer: owner._id,
      restaurant: restaurant._id,
      status: 'DELIVERED',
      addressSnapshot: {
        line1: 'x',
        location: { type: 'Point', coordinates: [73.18, 22.3] },
      },
      items: [{ menuItem: restaurant._id, name: 'x', unitPrice: 100, quantity: 1, lineTotal: 100 }],
      pricing: {
        subtotal: 100,
        discount: 0,
        deliveryFee: 0,
        packagingFee: 0,
        platformFee: 0,
        taxes: 0,
        total: 100,
      },
      paymentMethod: 'cod',
      paymentStatus: 'cod_pending',
      coupon: (await Coupon.findOne({ code: 'LIMITED' }))._id,
      couponCode: 'LIMITED',
      timeline: [],
    });
    const used = await request(app)
      .post(`${API}/coupons/validate`)
      .set(auth(token))
      .send({ code: 'LIMITED' });
    expect(used.status).toBe(400);
    expect(used.body.error.code).toBe('COUPON_USAGE_LIMIT');
  });
});
