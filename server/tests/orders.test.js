import request from 'supertest';
import app from '../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from './db.js';
import { Cart } from '../src/modules/cart/model.js';
import { Setting } from '../src/modules/settings/model.js';
import { Coupon } from '../src/modules/coupons/model.js';
import { canTransition, assertTransition } from '../src/modules/orders/stateMachine.js';
import { ApiError } from '../src/utils/ApiError.js';
import { ORDER_STATUS } from '../src/config/constants.js';
import { round1 } from '../src/utils/geo.js';
import { makeCustomer, seedRestaurant, seedMenuItem } from './helpers/phase4.js';

const API = '/api/v1';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

async function setup({ price = 15000, quantity = 1, restaurantSpec, addressOffset = null } = {}) {
  const customer = await makeCustomer();
  if (addressOffset) {
    customer.user.addresses[0].location.coordinates = addressOffset;
    await customer.user.save();
  }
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

function expectedDeliveryFee(distanceKm) {
  const base = 2500;
  const extra = Math.max(0, round1(distanceKm - 3));
  return base + Math.ceil(extra) * 800;
}

describe('order state machine', () => {
  test('allows the happy path and key branches', () => {
    expect(canTransition(ORDER_STATUS.PAYMENT_PENDING, ORDER_STATUS.PLACED)).toBe(true);
    expect(canTransition(ORDER_STATUS.PAYMENT_PENDING, ORDER_STATUS.PAYMENT_FAILED)).toBe(true);
    expect(canTransition(ORDER_STATUS.PLACED, ORDER_STATUS.ACCEPTED)).toBe(true);
    expect(canTransition(ORDER_STATUS.PLACED, ORDER_STATUS.REJECTED)).toBe(true);
    expect(canTransition(ORDER_STATUS.ACCEPTED, ORDER_STATUS.PREPARING)).toBe(true);
    expect(canTransition(ORDER_STATUS.PREPARING, ORDER_STATUS.READY)).toBe(true);
    expect(canTransition(ORDER_STATUS.READY, ORDER_STATUS.RIDER_ASSIGNED)).toBe(true);
    expect(canTransition(ORDER_STATUS.RIDER_ASSIGNED, ORDER_STATUS.PICKED_UP)).toBe(true);
    expect(canTransition(ORDER_STATUS.PICKED_UP, ORDER_STATUS.DELIVERED)).toBe(true);
  });

  test('rejects skips, backwards jumps and terminal states', () => {
    expect(canTransition(ORDER_STATUS.PLACED, ORDER_STATUS.DELIVERED)).toBe(false);
    expect(canTransition(ORDER_STATUS.ACCEPTED, ORDER_STATUS.PLACED)).toBe(false);
    expect(canTransition(ORDER_STATUS.DELIVERED, ORDER_STATUS.CANCELLED)).toBe(false);
    expect(canTransition(ORDER_STATUS.CANCELLED, ORDER_STATUS.ACCEPTED)).toBe(false);
    expect(canTransition(ORDER_STATUS.REJECTED, ORDER_STATUS.PLACED)).toBe(false);
    expect(() => assertTransition(ORDER_STATUS.DELIVERED, ORDER_STATUS.PREPARING)).toThrow(ApiError);
  });
});

describe('POST /orders/quote', () => {
  test('returns a server-calculated bill with GST, packaging and platform fees', async () => {
    const { token, addressId } = await setup({ price: 15000, quantity: 1 });

    const res = await request(app)
      .post(`${API}/orders/quote`)
      .set(auth(token))
      .send({ addressId });

    expect(res.status).toBe(200);
    const { pricing, distanceKm, isMinOrderMet, etaMinutes } = res.body.data;
    expect(pricing.subtotal).toBe(15000);
    expect(pricing.discount).toBe(0);
    expect(distanceKm).toBe(0);
    expect(pricing.deliveryFee).toBe(2500);
    expect(pricing.packagingFee).toBe(2000);
    expect(pricing.platformFee).toBe(500);
    expect(pricing.taxes).toBe(750);
    expect(pricing.total).toBe(15000 + 2500 + 2000 + 500 + 750);
    expect(isMinOrderMet).toBe(true);
    expect(etaMinutes).toBe(20);
  });

  test('delivery fee grows with distance from the restaurant', async () => {
    const { token, addressId } = await setup({ price: 30000, addressOffset: [73.1812, 22.3522] });

    const res = await request(app)
      .post(`${API}/orders/quote`)
      .set(auth(token))
      .send({ addressId });

    expect(res.status).toBe(200);
    expect(res.body.data.distanceKm).toBeGreaterThan(3);
    expect(res.body.data.pricing.deliveryFee).toBe(
      expectedDeliveryFee(res.body.data.distanceKm)
    );
    expect(res.body.data.pricing.deliveryFee).toBeGreaterThan(2500);
  });

  test('coupon discount is applied and taxes scale down with it', async () => {
    const { token, addressId, restaurant } = await setup({ price: 20000 });
    await Coupon.create({
      code: 'TEN',
      type: 'percent',
      value: 10,
      maxDiscount: 9000,
      minOrder: 0,
      validFrom: new Date(Date.now() - 1000),
      validTo: new Date(Date.now() + 100000),
      isActive: true,
      restaurant: null,
    });

    const res = await request(app)
      .post(`${API}/orders/quote`)
      .set(auth(token))
      .send({ addressId, couponCode: 'TEN' });

    expect(res.status).toBe(200);
    expect(res.body.data.pricing.subtotal).toBe(20000);
    expect(res.body.data.pricing.discount).toBe(2000);
    expect(res.body.data.pricing.taxes).toBe(900);
    expect(res.body.data.pricing.total).toBe(18000 + 2500 + 2000 + 500 + 900);
    expect(res.body.data.coupon.code).toBe('TEN');
    expect(String(restaurant._id)).toBeTruthy();
  });

  test('flags unmet minimum order instead of failing', async () => {
    const { token, addressId } = await setup({ price: 5000 });

    const res = await request(app)
      .post(`${API}/orders/quote`)
      .set(auth(token))
      .send({ addressId });

    expect(res.status).toBe(200);
    expect(res.body.data.isMinOrderMet).toBe(false);
    expect(res.body.data.minOrder).toBe(9900);
  });

  test('rejects empty cart, unknown address, closed restaurant and far address', async () => {
    const { token, addressId } = await setup();

    await request(app).post(`${API}/cart/clear`).set(auth(token));
    const empty = await request(app)
      .post(`${API}/orders/quote`)
      .set(auth(token))
      .send({ addressId });
    expect(empty.status).toBe(400);
    expect(empty.body.error.code).toBe('CART_EMPTY');

    const good = await setup({ price: 15000 });
    const noAddress = await request(app)
      .post(`${API}/orders/quote`)
      .set(auth(good.token))
      .send({ addressId: 'cccccccccccccccccccccccc' });
    expect(noAddress.status).toBe(404);
    expect(noAddress.body.error.code).toBe('ADDRESS_NOT_FOUND');

    const closed = await setup({
      price: 15000,
      restaurantSpec: { isOpen: false },
    });
    const closedRes = await request(app)
      .post(`${API}/orders/quote`)
      .set(auth(closed.token))
      .send({ addressId: closed.addressId });
    expect(closedRes.status).toBe(400);
    expect(closedRes.body.error.code).toBe('RESTAURANT_UNAVAILABLE');

    const far = await setup({
      price: 15000,
      addressOffset: [73.1812, 22.4072],
    });
    const farRes = await request(app)
      .post(`${API}/orders/quote`)
      .set(auth(far.token))
      .send({ addressId: far.addressId });
    expect(farRes.status).toBe(400);
    expect(farRes.body.error.code).toBe('OUT_OF_RADIUS');
  });
});

describe('POST /orders', () => {
  test('COD order becomes PLACED, snapshots the bill and clears the cart', async () => {
    const { token, addressId, restaurant, user } = await setup({ price: 25000, quantity: 2 });

    const res = await request(app)
      .post(`${API}/orders`)
      .set(auth(token))
      .send({ addressId, paymentMethod: 'cod', instructions: 'Less spicy' });

    expect(res.status).toBe(201);
    const order = res.body.data.order;
    expect(order.status).toBe('PLACED');
    expect(order.paymentStatus).toBe('cod_pending');
    expect(order.orderNo).toMatch(/^EATLY-\d{8}-[0-9A-F]{8}$/);
    expect(order.items[0].quantity).toBe(2);
    expect(order.items[0].lineTotal).toBe(50000);
    expect(order.pricing.total).toBeGreaterThan(0);
    expect(order.instructions).toBe('Less spicy');
    expect(res.body.data.payment).toBeNull();

    expect(await Cart.findOne({ user: user._id })).toBeNull();

    const detail = await request(app)
      .get(`${API}/orders/${order.id}`)
      .set(auth(token));
    expect(detail.status).toBe(200);
    expect(detail.body.data.timeline[0].status).toBe('PLACED');
    expect(String(detail.body.data.restaurant.id)).toBe(String(restaurant._id));
  });

  test('min order is enforced when placing', async () => {
    const { token, addressId } = await setup({ price: 5000 });

    const res = await request(app)
      .post(`${API}/orders`)
      .set(auth(token))
      .send({ addressId, paymentMethod: 'cod' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('MIN_ORDER_NOT_MET');
  });

  test('COD can be disabled from settings', async () => {
    const { token, addressId } = await setup({ price: 15000 });
    await Setting.create({ key: 'codEnabled', value: false });

    const res = await request(app)
      .post(`${API}/orders`)
      .set(auth(token))
      .send({ addressId, paymentMethod: 'cod' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('COD_DISABLED');
  });

  test('online order waits at PAYMENT_PENDING, keeps the cart and returns gateway details', async () => {
    const { token, addressId, user } = await setup({ price: 15000 });

    const res = await request(app)
      .post(`${API}/orders`)
      .set(auth(token))
      .send({ addressId, paymentMethod: 'online' });

    expect(res.status).toBe(201);
    expect(res.body.data.order.status).toBe('PAYMENT_PENDING');
    expect(res.body.data.order.paymentStatus).toBe('pending');
    expect(res.body.data.payment.provider).toBe('razorpay');
    expect(res.body.data.payment.orderId).toMatch(/^order_test_/);
    expect(res.body.data.payment.amount).toBe(res.body.data.order.pricing.total);
    expect(res.body.data.payment.keyId).toBe('rzp_test_dummykey');

    expect(await Cart.findOne({ user: user._id })).not.toBeNull();
  });
});

describe('GET /orders', () => {
  test('lists only your orders with pagination meta', async () => {
    const first = await setup({ price: 15000 });
    const second = await setup({ price: 30000 });

    await request(app)
      .post(`${API}/orders`)
      .set(auth(first.token))
      .send({ addressId: first.addressId, paymentMethod: 'cod' });
    await request(app)
      .post(`${API}/orders`)
      .set(auth(second.token))
      .send({ addressId: second.addressId, paymentMethod: 'cod' });

    const mine = await request(app).get(`${API}/orders`).set(auth(first.token));
    expect(mine.status).toBe(200);
    expect(mine.body.data).toHaveLength(1);
    expect(mine.body.meta.total).toBe(1);

    const forbidden = await request(app)
      .get(`${API}/orders/${mine.body.data[0].id}`)
      .set(auth(second.token));
    expect(forbidden.status).toBe(404);
    expect(forbidden.body.error.code).toBe('ORDER_NOT_FOUND');
  });
});

describe('POST /orders/:id/cancel', () => {
  test('customer can cancel a PLACED order before acceptance', async () => {
    const setupResult = await setup({ price: 15000 });
    const placed = await request(app)
      .post(`${API}/orders`)
      .set(auth(setupResult.token))
      .send({ addressId: setupResult.addressId, paymentMethod: 'cod' });

    const cancel = await request(app)
      .post(`${API}/orders/${placed.body.data.order.id}/cancel`)
      .set(auth(setupResult.token))
      .send({ reason: 'Changed my mind' });

    expect(cancel.status).toBe(200);
    expect(cancel.body.data.status).toBe('CANCELLED');
    expect(cancel.body.data.cancelReason).toBe('Changed my mind');
    expect(cancel.body.data.timeline).toHaveLength(2);
  });

  test('cancelling an accepted order is refused', async () => {
    const setupResult = await setup({ price: 15000 });
    const placed = await request(app)
      .post(`${API}/orders`)
      .set(auth(setupResult.token))
      .send({ addressId: setupResult.addressId, paymentMethod: 'cod' });

    const { Order } = await import('../src/modules/orders/model.js');
    const order = await Order.findById(placed.body.data.order.id);
    order.status = ORDER_STATUS.ACCEPTED;
    order.timeline.push({ status: ORDER_STATUS.ACCEPTED, by: 'restaurant', at: new Date() });
    await order.save();

    const cancel = await request(app)
      .post(`${API}/orders/${placed.body.data.order.id}/cancel`)
      .set(auth(setupResult.token))
      .send({ reason: 'Too late' });
    expect(cancel.status).toBe(400);
    expect(cancel.body.error.code).toBe('CANCEL_NOT_ALLOWED');
  });
});
