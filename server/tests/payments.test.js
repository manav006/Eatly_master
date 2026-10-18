import crypto from 'node:crypto';
import request from 'supertest';
import app from '../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from './db.js';
import { Payment } from '../src/modules/payments/model.js';
import { Order } from '../src/modules/orders/model.js';
import { Cart } from '../src/modules/cart/model.js';
import { makeCustomer, seedRestaurant, seedMenuItem } from './helpers/phase4.js';

const API = '/api/v1';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

function webhookSignature(raw) {
  return crypto.createHmac('sha256', 'test_webhook_secret').update(raw).digest('hex');
}

function checkoutSignature(orderId, paymentId) {
  return crypto.createHmac('sha256', 'test_key_secret').update(`${orderId}|${paymentId}`).digest('hex');
}

async function placeOnlineOrder({ price = 15000 } = {}) {
  const customer = await makeCustomer();
  const restaurant = await seedRestaurant();
  const item = await seedMenuItem(restaurant, { price });

  await request(app)
    .post(`${API}/cart/items`)
    .set(auth(customer.token))
    .send({
      restaurantId: String(restaurant._id),
      menuItemId: String(item._id),
    });

  const placed = await request(app)
    .post(`${API}/orders`)
    .set(auth(customer.token))
    .send({ addressId: customer.addressId, paymentMethod: 'online' });

  return { ...customer, restaurant, placed: placed.body.data };
}

function capturePayload(orderId, { eventId = 'evt_capture', paymentId = 'pay_abc123' } = {}) {
  return {
    event: 'payment.captured',
    payload: {
      payment: {
        entity: { id: paymentId, notes: { orderId } },
      },
    },
    meta: { eventId },
  };
}

async function sendWebhook(payload, { signature, eventId } = {}) {
  const raw = JSON.stringify(payload);
  let req = request(app).post(`${API}/payments/webhook/razorpay`);
  req = req.set('Content-Type', 'application/json');
  req = req.set('x-razorpay-signature', signature ?? webhookSignature(raw));
  if (eventId !== null) req = req.set('x-razorpay-event-id', eventId ?? payload.meta?.eventId ?? 'evt_1');
  return req.send(raw);
}

describe('POST /payments/webhook/razorpay', () => {
  test('rejects a bad signature', async () => {
    const { placed } = await placeOnlineOrder();
    const raw = JSON.stringify(capturePayload(placed.order.id));

    const res = await sendWebhook(JSON.parse(raw), { signature: 'wrong-signature' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_WEBHOOK_SIGNATURE');
  });

  test('payment.captured moves the order to PLACED, marks paid and clears the cart', async () => {
    const { token, placed, user } = await placeOnlineOrder();
    const payload = capturePayload(placed.order.id);

    const res = await sendWebhook(payload, { eventId: 'evt_capture_1' });
    expect(res.status).toBe(200);
    expect(res.body.data.handled).toBe(true);

    const order = await Order.findById(placed.order.id);
    expect(order.status).toBe('PLACED');
    expect(order.paymentStatus).toBe('paid');

    const payment = await Payment.findOne({ order: order._id });
    expect(payment.status).toBe('paid');
    expect(payment.gatewayPaymentId).toBe('pay_abc123');
    expect(payment.processedEventIds).toContain('evt_capture_1');

    expect(await Cart.findOne({ user: user._id })).toBeNull();

    const detail = await request(app).get(`${API}/orders/${order._id}`).set(auth(token));
    expect(detail.body.data.timeline.filter((entry) => entry.status === 'PLACED')).toHaveLength(1);
  });

  test('is idempotent: replaying events does not double-process', async () => {
    const { token, placed } = await placeOnlineOrder();
    const payload = capturePayload(placed.order.id, { eventId: 'evt_same' });

    await sendWebhook(payload, { eventId: 'evt_same' });
    const replay = await sendWebhook(payload, { eventId: 'evt_same' });
    expect(replay.status).toBe(200);
    expect(replay.body.data.duplicate).toBe(true);

    const different = capturePayload(placed.order.id, { eventId: 'evt_later' });
    await sendWebhook(different, { eventId: 'evt_later' });

    const order = await Order.findById(placed.order.id);
    expect(order.status).toBe('PLACED');
    expect(order.timeline.filter((entry) => entry.note?.startsWith('Payment confirmed'))).toHaveLength(1);
    expect(order.timeline.filter((entry) => entry.status === 'PLACED')).toHaveLength(1);

    const detail = await request(app).get(`${API}/orders/${order._id}`).set(auth(token));
    expect(detail.status).toBe(200);
  });

  test('payment.failed moves the order to PAYMENT_FAILED and keeps the cart', async () => {
    const { placed, user } = await placeOnlineOrder();

    const payload = {
      event: 'payment.failed',
      payload: {
        payment: {
          entity: {
            id: 'pay_fail1',
            error_description: 'Card declined',
            notes: { orderId: placed.order.id },
          },
        },
      },
    };
    const res = await sendWebhook(payload, { eventId: 'evt_fail_1' });
    expect(res.status).toBe(200);

    const order = await Order.findById(placed.order.id);
    expect(order.status).toBe('PAYMENT_FAILED');
    expect(order.paymentStatus).toBe('failed');

    const payment = await Payment.findOne({ order: order._id });
    expect(payment.status).toBe('failed');

    expect(await Cart.findOne({ user: user._id })).not.toBeNull();
  });

  test('ignores events for unknown orders without crashing', async () => {
    const payload = capturePayload('aaaaaaaaaaaaaaaaaaaaaaaa');
    const res = await sendWebhook(payload, { eventId: 'evt_unknown' });
    expect(res.status).toBe(200);
    expect(res.body.data.handled).toBe(false);
  });
});

describe('POST /payments/:orderId/verify (checkout callback)', () => {
  test('valid signature captures the payment', async () => {
    const { token, placed } = await placeOnlineOrder();
    const rzpOrderId = placed.payment.orderId;
    const paymentId = 'pay_checkout1';

    const res = await request(app)
      .post(`${API}/payments/${placed.order.id}/verify`)
      .set(auth(token))
      .send({
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: checkoutSignature(rzpOrderId, paymentId),
      });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('PLACED');
  });

  test('wrong signature is rejected', async () => {
    const { token, placed } = await placeOnlineOrder();
    const rzpOrderId = placed.payment.orderId;

    const res = await request(app)
      .post(`${API}/payments/${placed.order.id}/verify`)
      .set(auth(token))
      .send({
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: 'pay_x',
        razorpay_signature: 'deadbeef',
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PAYMENT_SIGNATURE');
  });

  test('another customer cannot verify your payment', async () => {
    const { placed } = await placeOnlineOrder();
    const other = await makeCustomer();
    const rzpOrderId = placed.payment.orderId;

    const res = await request(app)
      .post(`${API}/payments/${placed.order.id}/verify`)
      .set(auth(other.token))
      .send({
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: 'pay_y',
        razorpay_signature: checkoutSignature(rzpOrderId, 'pay_y'),
      });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ORDER_NOT_FOUND');
  });
});

describe('payment failure keeps the cart (the spec retry path)', () => {
  test('after PAYMENT_FAILED the customer can place a fresh order from the same cart', async () => {
    const { token, placed, user, addressId } = await placeOnlineOrder();

    await sendWebhook(
      {
        event: 'payment.failed',
        payload: {
          payment: { entity: { id: 'pf', error_description: 'declined', notes: { orderId: placed.order.id } } },
        },
      },
      { eventId: 'evt_f' }
    );

    expect(await Cart.findOne({ user: user._id })).not.toBeNull();

    const retry = await request(app)
      .post(`${API}/orders`)
      .set(auth(token))
      .send({ addressId, paymentMethod: 'cod' });

    expect(retry.status).toBe(201);
    expect(retry.body.data.order.status).toBe('PLACED');
    expect(retry.body.data.order.id).not.toBe(placed.order.id);

    const failed = await Order.findById(placed.order.id);
    expect(failed.status).toBe('PAYMENT_FAILED');
  });
});

describe('refunds on cancellation', () => {
  test('cancelling a paid online order refunds it', async () => {
    const { token, placed } = await placeOnlineOrder();
    await sendWebhook(capturePayload(placed.order.id, { paymentId: 'pay_refundme' }), {
      eventId: 'evt_r',
    });

    const cancel = await request(app)
      .post(`${API}/orders/${placed.order.id}/cancel`)
      .set(auth(token))
      .send({ reason: 'Long wait' });

    expect(cancel.status).toBe(200);
    expect(cancel.body.data.status).toBe('CANCELLED');
    expect(cancel.body.data.paymentStatus).toBe('refunded');

    const payment = await Payment.findOne({ order: placed.order.id });
    expect(payment.refundStatus).toBe('processed');
    expect(payment.refundAmount).toBe(payment.amount);
  });
});
