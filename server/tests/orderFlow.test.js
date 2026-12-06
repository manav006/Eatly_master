import http from 'node:http';
import request from 'supertest';
import { io as ioClient } from 'socket.io-client';
import app from '../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from './db.js';
import { Order } from '../src/modules/orders/model.js';
import { User } from '../src/modules/users/model.js';
import { sweepStaleOrders } from '../src/jobs/sweeps.js';
import { initSocket } from '../src/realtime/socket.js';
import { ORDER_STATUS } from '../src/config/constants.js';
import {
  makeCustomer,
  seedRestaurant,
  seedMenuItem,
  tokenFor,
} from './helpers/phase4.js';

const API = '/api/v1';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

async function orderContext() {
  const customer = await makeCustomer();
  const restaurant = await seedRestaurant();
  const item = await seedMenuItem(restaurant, { price: 15000 });
  const owner = await User.findById(restaurant.owner);
  return { customer, restaurant, item, owner, ownerToken: tokenFor(owner) };
}

async function placeOrder(context) {
  await request(app)
    .post(`${API}/cart/items`)
    .set(auth(context.customer.token))
    .send({
      restaurantId: String(context.restaurant._id),
      menuItemId: String(context.item._id),
      quantity: 1,
    });

  const res = await request(app)
    .post(`${API}/orders`)
    .set(auth(context.customer.token))
    .send({ addressId: context.customer.addressId });

  return res.body.data.order;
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

describe('restaurant order actions', () => {
  test('accept -> preparing -> ready -> picked up -> delivered', async () => {
    const context = await orderContext();
    const order = await placeOrder(context);

    const accept = await request(app)
      .post(`${API}/restaurant-portal/orders/${order.id}/accept`)
      .set(auth(context.ownerToken))
      .send({ prepTimeMin: 20 });
    expect(accept.status).toBe(200);
    expect(accept.body.data.status).toBe('ACCEPTED');
    expect(accept.body.data.prepTimeMin).toBe(20);
    expect(accept.body.data.acceptedAt).toBeTruthy();
    expect(accept.body.data.timeline).toHaveLength(2);

    const preparing = await request(app)
      .post(`${API}/restaurant-portal/orders/${order.id}/preparing`)
      .set(auth(context.ownerToken));
    expect(preparing.status).toBe(200);
    expect(preparing.body.data.status).toBe('PREPARING');

    const ready = await request(app)
      .post(`${API}/restaurant-portal/orders/${order.id}/ready`)
      .set(auth(context.ownerToken));
    expect(ready.status).toBe(200);
    expect(ready.body.data.status).toBe('READY');
    expect(ready.body.data.readyAt).toBeTruthy();

    const pickedUp = await request(app)
      .post(`${API}/dev/orders/${order.id}/advance`)
      .set(auth(context.customer.token));
    expect(pickedUp.status).toBe(200);
    expect(pickedUp.body.data.status).toBe('PICKED_UP');
    expect(pickedUp.body.data.pickedUpAt).toBeTruthy();

    const delivered = await request(app)
      .post(`${API}/dev/orders/${order.id}/advance`)
      .set(auth(context.customer.token));
    expect(delivered.status).toBe(200);
    expect(delivered.body.data.status).toBe('DELIVERED');
    expect(delivered.body.data.deliveredAt).toBeTruthy();
    expect(delivered.body.data.cashCollectedAt).toBeTruthy();

    const tooFar = await request(app)
      .post(`${API}/dev/orders/${order.id}/advance`)
      .set(auth(context.customer.token));
    expect(tooFar.status).toBe(409);
    expect(tooFar.body.error.code).toBe('DEV_ADVANCE_NOT_ALLOWED');
  });

  test('invalid transitions return INVALID_STATUS_TRANSITION', async () => {
    const context = await orderContext();
    const order = await placeOrder(context);

    const readyTooEarly = await request(app)
      .post(`${API}/restaurant-portal/orders/${order.id}/ready`)
      .set(auth(context.ownerToken));
    expect(readyTooEarly.status).toBe(409);
    expect(readyTooEarly.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    await request(app)
      .post(`${API}/restaurant-portal/orders/${order.id}/accept`)
      .set(auth(context.ownerToken))
      .send({ prepTimeMin: 10 });

    const acceptTwice = await request(app)
      .post(`${API}/restaurant-portal/orders/${order.id}/accept`)
      .set(auth(context.ownerToken))
      .send({ prepTimeMin: 10 });
    expect(acceptTwice.status).toBe(409);
    expect(acceptTwice.body.error.code).toBe('INVALID_STATUS_TRANSITION');
  });

  test('only the restaurant can accept and only the customer can cancel', async () => {
    const context = await orderContext();
    const order = await placeOrder(context);

    const customerAccept = await request(app)
      .post(`${API}/restaurant-portal/orders/${order.id}/accept`)
      .set(auth(context.customer.token))
      .send({ prepTimeMin: 10 });
    expect(customerAccept.status).toBe(403);
    expect(customerAccept.body.error.code).toBe('FORBIDDEN');

    const cancel = await request(app)
      .post(`${API}/orders/${order.id}/cancel`)
      .set(auth(context.customer.token))
      .send({ reason: 'Changed my mind' });
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.status).toBe('CANCELLED');
    expect(cancel.body.data.cancelledAt).toBeTruthy();

    const acceptCancelled = await request(app)
      .post(`${API}/restaurant-portal/orders/${order.id}/accept`)
      .set(auth(context.ownerToken))
      .send({ prepTimeMin: 10 });
    expect(acceptCancelled.status).toBe(409);
    expect(acceptCancelled.body.error.code).toBe('INVALID_STATUS_TRANSITION');
  });

  test('a restaurant cannot see or touch another restaurant order', async () => {
    const context = await orderContext();
    const order = await placeOrder(context);

    const other = await orderContext();

    const accept = await request(app)
      .post(`${API}/restaurant-portal/orders/${order.id}/accept`)
      .set(auth(other.ownerToken))
      .send({ prepTimeMin: 10 });
    expect(accept.status).toBe(404);
    expect(accept.body.error.code).toBe('ORDER_NOT_FOUND');

    const detail = await request(app)
      .get(`${API}/restaurant-portal/orders/${order.id}`)
      .set(auth(other.ownerToken));
    expect(detail.status).toBe(404);

    const list = await request(app)
      .get(`${API}/restaurant-portal/orders`)
      .set(auth(other.ownerToken));
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(0);
  });

  test('restaurant list returns own orders with acceptTimeoutMin', async () => {
    const context = await orderContext();
    const order = await placeOrder(context);

    const list = await request(app)
      .get(`${API}/restaurant-portal/orders?status=PLACED`)
      .set(auth(context.ownerToken));
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].id).toBe(order.id);
    expect(list.body.meta.acceptTimeoutMin).toBe(3);

    // Another restaurant's PLACED order must not show up here.
    await placeOrder(await orderContext());
    const again = await request(app)
      .get(`${API}/restaurant-portal/orders?status=PLACED`)
      .set(auth(context.ownerToken));
    expect(again.body.data).toHaveLength(1);
  });

  test('reject stores the reason', async () => {
    const context = await orderContext();
    const order = await placeOrder(context);

    const reject = await request(app)
      .post(`${API}/restaurant-portal/orders/${order.id}/reject`)
      .set(auth(context.ownerToken))
      .send({ reason: 'Out of ingredients' });
    expect(reject.status).toBe(200);
    expect(reject.body.data.status).toBe('REJECTED');
    expect(reject.body.data.rejectReason).toBe('Out of ingredients');
    expect(reject.body.data.rejectedAt).toBeTruthy();
  });
});

describe('accept-timeout sweep', () => {
  test('auto-rejects stale PLACED orders once, even if run twice', async () => {
    const context = await orderContext();
    const order = await placeOrder(context);
    const fresh = await placeOrder(await orderContext());

    await Order.updateOne(
      { _id: order.id },
      { $set: { placedAt: new Date(Date.now() - 5 * 60 * 1000) } }
    );

    const first = await sweepStaleOrders();
    expect(first).toBe(1);

    const updated = await Order.findById(order.id);
    expect(updated.status).toBe(ORDER_STATUS.REJECTED);
    expect(updated.rejectReason).toBe('Restaurant did not respond');
    expect(updated.timeline.filter((entry) => entry.status === 'REJECTED')).toHaveLength(1);

    const second = await sweepStaleOrders();
    expect(second).toBe(0);
    const afterSecond = await Order.findById(order.id);
    expect(afterSecond.timeline.filter((entry) => entry.status === 'REJECTED')).toHaveLength(1);

    const stillFresh = await Order.findById(fresh.id);
    expect(stillFresh.status).toBe(ORDER_STATUS.PLACED);
  });
});

describe('dev advance route', () => {
  test('is blocked when NODE_ENV is production', async () => {
    const context = await orderContext();
    const order = await placeOrder(context);
    const original = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const res = await request(app)
        .post(`${API}/dev/orders/${order.id}/advance`)
        .set(auth(context.customer.token));
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('DEV_ONLY');
    } finally {
      process.env.NODE_ENV = original;
    }
  });

  test('only the order owner or an admin can advance it', async () => {
    const context = await orderContext();
    const order = await placeOrder(context);
    await Order.updateOne(
      { _id: order.id },
      { $set: { status: ORDER_STATUS.READY }, $push: { timeline: { status: 'READY', by: 'restaurant', at: new Date() } } }
    );

    const stranger = await makeCustomer();
    const res = await request(app)
      .post(`${API}/dev/orders/${order.id}/advance`)
      .set(auth(stranger.token));
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ORDER_NOT_FOUND');
  });
});

describe('socket auth and order events', () => {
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

  test('rejects a connection without a token', async () => {
    const socket = connect(null);
    const error = await waitFor(socket, 'connect_error');
    expect(error.message).toBe('AUTH_REQUIRED');
  });

  test('rejects a connection with an invalid token', async () => {
    const socket = connect('not-a-real-token');
    const error = await waitFor(socket, 'connect_error');
    expect(error.message).toBe('INVALID_TOKEN');
  });

  test('restaurant owner receives order:new and the customer receives order:status', async () => {
    const context = await orderContext();

    const ownerSocket = connect(context.ownerToken);
    await waitFor(ownerSocket, 'connect');
    // The server joins the restaurant room right after connecting.
    await new Promise((resolve) => setTimeout(resolve, 200));

    const customerSocket = connect(context.customer.token);
    await waitFor(customerSocket, 'connect');

    const newOrderEvent = waitFor(ownerSocket, 'order:new');
    const order = await placeOrder(context);
    const newOrder = await newOrderEvent;
    expect(newOrder.orderId).toBe(order.id);
    expect(newOrder.status).toBe('PLACED');

    const statusEvent = waitFor(customerSocket, 'order:status');
    await request(app)
      .post(`${API}/restaurant-portal/orders/${order.id}/accept`)
      .set(auth(context.ownerToken))
      .send({ prepTimeMin: 15 });
    const status = await statusEvent;
    expect(status.orderId).toBe(order.id);
    expect(status.status).toBe('ACCEPTED');
  });

  test('a customer can join only their own order room', async () => {
    const context = await orderContext();
    const order = await placeOrder(context);
    const stranger = await makeCustomer();

    const strangerSocket = connect(stranger.token);
    await waitFor(strangerSocket, 'connect');
    const denied = await new Promise((resolve) => strangerSocket.emit('order:join', order.id, resolve));
    expect(denied.ok).toBe(false);

    const ownerSocket = connect(context.customer.token);
    await waitFor(ownerSocket, 'connect');
    const allowed = await new Promise((resolve) => ownerSocket.emit('order:join', order.id, resolve));
    expect(allowed.ok).toBe(true);
  });
});
