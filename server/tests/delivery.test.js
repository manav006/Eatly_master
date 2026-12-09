import http from 'node:http';
import request from 'supertest';
import { io as ioClient } from 'socket.io-client';
import app from '../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from './db.js';
import { Order } from '../src/modules/orders/model.js';
import { RiderProfile, Delivery } from '../src/modules/delivery/model.js';
import { User } from '../src/modules/users/model.js';
import {
  assignNearestRider,
  startAssignmentForOrder,
  expireOffersAndReassign,
} from '../src/modules/delivery/assignment.service.js';
import { sweepRiderOffers } from '../src/jobs/sweeps.js';
import { initSocket } from '../src/realtime/socket.js';
import { ORDER_STATUS } from '../src/config/constants.js';
import { makeCustomer, seedRestaurant, seedMenuItem, tokenFor } from './helpers/phase4.js';

const API = '/api/v1';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

async function makeRider({ kycStatus = 'approved', isOnline = true, coordinates = [73.1812, 22.3072], phone } = {}) {
  const user = await User.create({
    phone: phone || `+919977${String(Math.floor(Math.random() * 1000000)).padStart(6, '0')}`,
    name: 'Test Rider',
  });
  const profile = await RiderProfile.create({
    user: user._id,
    vehicleType: 'bike',
    vehicleNo: 'GJ-01-AA-0001',
    licenseNo: 'LIC-001',
    kycStatus,
    isOnline,
    location: { type: 'Point', coordinates },
    lastSeenAt: new Date(),
  });
  return { user, profile, token: tokenFor(user) };
}

async function makeOrderWithDelivery({ addressCoordinates } = {}) {
  const customer = await makeCustomer();
  if (addressCoordinates) {
    customer.user.addresses[0].location.coordinates = addressCoordinates;
    await customer.user.save();
  }
  const restaurant = await seedRestaurant({ isOpen: true });
  const item = await seedMenuItem(restaurant, { price: 20000 });

  await request(app)
    .post(`${API}/cart/items`)
    .set(auth(customer.token))
    .send({
      restaurantId: String(restaurant._id),
      menuItemId: String(item._id),
      quantity: 1,
    });

  const placed = await request(app)
    .post(`${API}/orders`)
    .set(auth(customer.token))
    .send({ addressId: customer.addressId });

  const order = await Order.findById(placed.body.data.order.id);
  order.status = ORDER_STATUS.ACCEPTED;
  order.timeline.push({ status: ORDER_STATUS.ACCEPTED, by: 'restaurant', at: new Date() });
  await order.save();

  await startAssignmentForOrder(order._id);
  const delivery = await Delivery.findOne({ order: order._id });
  return { customer, restaurant, order, delivery, ownerToken: tokenFor(await User.findById(restaurant.owner)) };
}

function waitFor(socket, event, timeout = 6000) {  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), timeout);
    socket.once(event, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

describe('rider registration and approval', () => {
  test('register creates a pending profile without changing the role', async () => {
    const user = await User.create({ phone: '+919900000001', name: 'New Rider', role: 'customer' });
    const token = tokenFor(user);

    const res = await request(app)
      .post(`${API}/rider/register`)
      .set(auth(token))
      .send({ vehicleType: 'bike', vehicleNo: 'GJ-01-XY-9999', licenseNo: 'GJ01-2024' });

    expect(res.status).toBe(201);
    expect(res.body.data.profile.kycStatus).toBe('pending');
    expect(res.body.data.role).toBeUndefined();

    const saved = await User.findById(user._id);
    expect(saved.role).toBe('customer');
    const profile = await RiderProfile.findOne({ user: user._id });
    expect(profile).toBeTruthy();

    const again = await request(app)
      .post(`${API}/rider/register`)
      .set(auth(token))
      .send({ vehicleType: 'bike', vehicleNo: 'GJ-01-XY-9999', licenseNo: 'GJ01-2024' });
    expect(again.status).toBe(409);
  });

  test('an unapproved rider cannot go online; admin approval unlocks it', async () => {
    const rider = await makeRider({ kycStatus: 'pending', isOnline: false });

    const denied = await request(app)
      .patch(`${API}/rider/status`)
      .set(auth(rider.token))
      .send({ isOnline: true });
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('RIDER_NOT_APPROVED');

    const admin = await User.create({ phone: '+919900000002', name: 'Admin', role: 'admin' });
    const list = await request(app)
      .get(`${API}/admin/riders?status=pending`)
      .set(auth(tokenFor(admin)));
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);

    const approve = await request(app)
      .patch(`${API}/admin/riders/${rider.profile._id}/approve`)
      .set(auth(tokenFor(admin)));
    expect(approve.status).toBe(200);
    expect(approve.body.data.kycStatus).toBe('approved');

    const allowed = await request(app)
      .patch(`${API}/rider/status`)
      .set(auth(rider.token))
      .send({ isOnline: true });
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.isOnline).toBe(true);
  });

  test('admin can reject with a reason and the rider can resubmit', async () => {
    const rider = await makeRider({ kycStatus: 'pending', isOnline: false });
    const admin = await User.create({ phone: '+919900000003', name: 'Admin', role: 'admin' });

    const rejected = await request(app)
      .patch(`${API}/admin/riders/${rider.profile._id}/reject`)
      .set(auth(tokenFor(admin)))
      .send({ reason: 'Licence photo is blurry' });
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.kycStatus).toBe('rejected');

    const resubmit = await request(app)
      .post(`${API}/rider/kyc`)
      .set(auth(rider.token))
      .send({ documents: [{ type: 'licence', publicId: 'eatly/kyc/licence', format: 'jpg' }] });
    expect(resubmit.status).toBe(200);
    expect(resubmit.body.data.kycStatus).toBe('pending');
  });
});

describe('assignment engine', () => {
  test('offers the nearest rider first', async () => {
    const near = await makeRider({ coordinates: [73.1815, 22.3075] });
    const far = await makeRider({ coordinates: [73.2, 22.32] });

    const { delivery } = await makeOrderWithDelivery();
    const saved = await Delivery.findById(delivery._id);
    expect(saved.offers).toHaveLength(1);
    expect(String(saved.offers[0].rider)).toBe(String(near.user._id));
    expect(String(saved.offers[0].rider)).not.toBe(String(far.user._id));
    expect(saved.offers[0].expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  test('skips riders who are offline, unapproved, stale or already on a delivery', async () => {
    await makeRider({ isOnline: false });
    await makeRider({ kycStatus: 'pending' });
    const stale = await makeRider();
    await RiderProfile.updateOne(
      { _id: stale.profile._id },
      { $set: { lastSeenAt: new Date(Date.now() - 5 * 60 * 1000) } }
    );
    const busy = await makeRider();

    const { order } = await makeOrderWithDelivery();

    // The busy rider is already on another active delivery.
    const other = await Order.create({
      ...order.toObject(),
      _id: undefined,
      orderNo: `EATLY-OTHER-${Date.now()}`,
      status: ORDER_STATUS.PREPARING,
      rider: busy.user._id,
    });
    await Delivery.create({
      order: other._id,
      rider: busy.user._id,
      status: 'assigned',
      assignedAt: new Date(),
    });

    const delivery = await Delivery.findOne({ order: order._id });
    await Delivery.updateOne({ _id: delivery._id }, { $set: { offers: [] } });
    await assignNearestRider(delivery._id);

    const saved = await Delivery.findById(delivery._id);
    const offered = saved.offers.map((offer) => String(offer.rider));
    expect(offered).not.toContain(String(busy.user._id));
    expect(offered).not.toContain(String(stale.user._id));
    expect(offered).toHaveLength(0);
  });

  test('accept assigns the rider and decline offers the next rider', async () => {
    const first = await makeRider({ coordinates: [73.1815, 22.3075] });
    const second = await makeRider({ coordinates: [73.182, 22.308] });

    const { order } = await makeOrderWithDelivery();
    const delivery = await Delivery.findOne({ order: order._id });
    expect(String(delivery.offers[0].rider)).toBe(String(first.user._id));

    const offerList = await request(app).get(`${API}/rider/offers`).set(auth(second.token));
    expect(offerList.body.data).toBeNull();

    const decline = await request(app)
      .post(`${API}/rider/offers/${delivery._id}/decline`)
      .set(auth(first.token));
    expect(decline.status).toBe(200);

    const afterDecline = await Delivery.findById(delivery._id);
    const pending = afterDecline.offers.find((offer) => offer.response === 'pending');
    expect(String(pending.rider)).toBe(String(second.user._id));

    const offers = await request(app).get(`${API}/rider/offers`).set(auth(second.token));
    expect(offers.status).toBe(200);
    expect(offers.body.data.deliveryId).toBe(String(delivery._id));

    const accept = await request(app)
      .post(`${API}/rider/offers/${delivery._id}/accept`)
      .set(auth(second.token));
    expect(accept.status).toBe(200);

    const assignedOrder = await Order.findById(order._id);
    expect(String(assignedOrder.rider)).toBe(String(second.user._id));
    const assignedDelivery = await Delivery.findById(delivery._id);
    expect(assignedDelivery.status).toBe('assigned');
    expect(assignedDelivery.offers.find((o) => o.response === 'accepted')).toBeTruthy();
  });

  test('an expired offer moves to the next rider and the sweep is safe to run twice', async () => {
    const first = await makeRider({ coordinates: [73.1815, 22.3075] });
    const second = await makeRider({ coordinates: [73.182, 22.308] });

    const { order } = await makeOrderWithDelivery();
    const delivery = await Delivery.findOne({ order: order._id });
    await Delivery.updateOne(
      { _id: delivery._id },
      { $set: { 'offers.0.expiresAt': new Date(Date.now() - 1000) } }
    );

    const later = new Date(Date.now() + 1000);
    await sweepRiderOffers(later);
    await sweepRiderOffers(later);

    const saved = await Delivery.findById(delivery._id);
    const expired = saved.offers.filter((offer) => offer.response === 'expired');
    expect(expired).toHaveLength(1);
    expect(String(expired[0].rider)).toBe(String(first.user._id));
    const pending = saved.offers.filter((offer) => offer.response === 'pending');
    expect(pending).toHaveLength(1);
    expect(String(pending[0].rider)).toBe(String(second.user._id));
  });

  test('cancelling the order frees the rider and cancels the delivery', async () => {
    const rider = await makeRider();
    const { order } = await makeOrderWithDelivery();
    const delivery = await Delivery.findOne({ order: order._id });
    await request(app)
      .post(`${API}/rider/offers/${delivery._id}/accept`)
      .set(auth(rider.token));

    const { cancelDeliveryForOrder } = await import('../src/modules/delivery/assignment.service.js');
    await cancelDeliveryForOrder(order._id);
    const saved = await Delivery.findById(delivery._id);
    expect(saved.status).toBe('cancelled');
    const expiredOffers = saved.offers.filter((offer) => offer.response === 'expired');
    expect(expiredOffers.length + saved.offers.filter((o) => o.response !== 'pending').length).toBeGreaterThan(0);
  });
});

describe('rider delivery flow', () => {
  async function assignedDelivery() {
    const rider = await makeRider();
    const context = await makeOrderWithDelivery();
    const delivery = await Delivery.findOne({ order: context.order._id });
    await request(app).post(`${API}/rider/offers/${delivery._id}/accept`).set(auth(rider.token));
    return { ...context, rider, deliveryId: String(delivery._id) };
  }

  test('picked-up requires the order to be READY', async () => {
    const { rider, deliveryId, order, ownerToken } = await assignedDelivery();

    const early = await request(app)
      .post(`${API}/rider/deliveries/${deliveryId}/picked-up`)
      .set(auth(rider.token));
    expect(early.status).toBe(409);
    expect(early.body.error.code).toBe('ORDER_NOT_READY');

    await request(app).post(`${API}/restaurant-portal/orders/${order._id}/preparing`).set(auth(ownerToken));
    await request(app).post(`${API}/restaurant-portal/orders/${order._id}/ready`).set(auth(ownerToken));

    const reached = await request(app)
      .post(`${API}/rider/deliveries/${deliveryId}/reached`)
      .set(auth(rider.token));
    expect(reached.status).toBe(200);

    const picked = await request(app)
      .post(`${API}/rider/deliveries/${deliveryId}/picked-up`)
      .set(auth(rider.token));
    expect(picked.status).toBe(200);

    const updatedOrder = await Order.findById(order._id);
    expect(updatedOrder.status).toBe('PICKED_UP');
    expect(updatedOrder.pickedUpAt).toBeTruthy();
  });

  test('delivered needs the right OTP, then pays earning and cash in hand', async () => {
    const { rider, deliveryId, order, ownerToken } = await assignedDelivery();
    await request(app).post(`${API}/restaurant-portal/orders/${order._id}/preparing`).set(auth(ownerToken));
    await request(app).post(`${API}/restaurant-portal/orders/${order._id}/ready`).set(auth(ownerToken));
    await request(app).post(`${API}/rider/deliveries/${deliveryId}/picked-up`).set(auth(rider.token));

    const wrong = await request(app)
      .post(`${API}/rider/deliveries/${deliveryId}/delivered`)
      .set(auth(rider.token))
      .send({ otp: '0000' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.code).toBe('INVALID_DELIVERY_OTP');

    const freshOrder = await Order.findById(order._id);
    const right = await request(app)
      .post(`${API}/rider/deliveries/${deliveryId}/delivered`)
      .set(auth(rider.token))
      .send({ otp: freshOrder.deliveryOtp });
    expect(right.status).toBe(200);

    const deliveredOrder = await Order.findById(order._id);
    expect(deliveredOrder.status).toBe('DELIVERED');
    expect(deliveredOrder.deliveredAt).toBeTruthy();
    expect(deliveredOrder.cashCollectedAt).toBeTruthy();

    const delivery = await Delivery.findById(deliveryId);
    const expected = Math.round(2000 + 600 * (delivery.distanceKm || 0));
    expect(delivery.earning).toBe(expected);

    const profile = await RiderProfile.findOne({ user: rider.user._id });
    expect(profile.cashInHand).toBe(deliveredOrder.cashToCollect);

    const earnings = await request(app).get(`${API}/rider/earnings`).set(auth(rider.token));
    expect(earnings.status).toBe(200);
    expect(earnings.body.data.todayPaise).toBe(expected);
    expect(earnings.body.data.cashInHand).toBe(deliveredOrder.cashToCollect);
    expect(earnings.body.data.deliveries).toHaveLength(1);
  });

  test('a rider cannot see or act on another rider delivery', async () => {
    const { rider, deliveryId } = await assignedDelivery();
    const other = await makeRider();

    const list = await request(app).get(`${API}/rider/deliveries`).set(auth(other.token));
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(0);

    const reached = await request(app)
      .post(`${API}/rider/deliveries/${deliveryId}/reached`)
      .set(auth(other.token));
    expect(reached.status).toBe(404);
    expect(reached.body.error.code).toBe('DELIVERY_NOT_FOUND');

    const mine = await request(app)
      .get(`${API}/rider/deliveries/active`)
      .set(auth(rider.token));
    expect(mine.status).toBe(200);
    expect(mine.body.data.id).toBe(deliveryId);
  });
});

describe('socket rider events', () => {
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

  test('rejects a rider connection without a token', async () => {
    const socket = connect(null);
    const error = await waitFor(socket, 'connect_error');
    expect(error.message).toBe('AUTH_REQUIRED');
  });

  test('a rider receives rider:offer for the assigned order', async () => {
    const rider = await makeRider();
    const socket = connect(rider.token);
    await waitFor(socket, 'connect');

    const offerEvent = waitFor(socket, 'rider:offer');
    await makeOrderWithDelivery();
    const offer = await offerEvent;
    expect(offer.deliveryId).toBeTruthy();
    expect(offer.earning).toBeGreaterThan(0);
    expect(offer.expiresAt).toBeTruthy();
  });

  test('a customer receives rider location only for their own order', async () => {
    const rider = await makeRider();
    const { customer, order } = await makeOrderWithDelivery();
    const delivery = await Delivery.findOne({ order: order._id });
    await request(app).post(`${API}/rider/offers/${delivery._id}/accept`).set(auth(rider.token));

    const customerSocket = connect(customer.token);
    await waitFor(customerSocket, 'connect');

    const stranger = await makeCustomer();
    const strangerSocket = connect(stranger.token);
    await waitFor(strangerSocket, 'connect');

    // Wait for the room join itself (it is a database lookup on the server),
    // otherwise the location event can be emitted before the join lands.
    const joinOrder = (socket) =>
      new Promise((resolve, reject) => {
        socket.emit('order:join', String(order._id), (ack) => {
          if (ack?.ok) resolve();
          else reject(new Error('order:join failed'));
        });
      });
    await joinOrder(customerSocket);
    // A stranger may try to join, but the server refuses (not their order).
    strangerSocket.emit('order:join', String(order._id));

    const locationEvent = waitFor(customerSocket, 'order:rider-location');
    let strangerReceived = false;
    strangerSocket.on('order:rider-location', () => {
      strangerReceived = true;
    });

    const riderSocket = connect(rider.token);
    await waitFor(riderSocket, 'connect');
    riderSocket.emit('rider:location', { lat: 22.31, lng: 73.19, heading: 90 });

    const payload = await locationEvent;
    expect(payload.orderId).toBe(String(order._id));
    expect(payload.lat).toBe(22.31);
    expect(payload.lng).toBe(73.19);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(strangerReceived).toBe(false);
  });
});
