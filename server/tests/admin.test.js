import http from 'node:http';
import { jest } from '@jest/globals';
import { AuditLog } from '../src/modules/admin/transaction.js';
import { once } from 'node:events';
import request from 'supertest';
import { io as connect } from 'socket.io-client';
import app from '../src/app.js';
import { initSocket } from '../src/realtime/socket.js';
import { swaggerDocument } from '../src/config/swagger.js';
import { startTestDb, stopTestDb, clearTestDb } from './db.js';
import { CENTER, makeUser, makeCustomer, seedRestaurant, seedMenuItem, tokenFor } from './helpers/phase4.js';
import { Delivery, RiderProfile } from '../src/modules/delivery/model.js';
import { Order } from '../src/modules/orders/model.js';
import { User } from '../src/modules/users/model.js';

const base = '/api/v1/admin';
let admin, server, io;
const sockets = [];
const header = user => ({ Authorization: 'Bearer ' + tokenFor(user) });
const api = (method, path, actor = admin) => request(app)[method](base + path).set(header(actor));
beforeAll(async () => {
  await startTestDb();
  server = http.createServer(app);
  io = initSocket(server);
  await new Promise(resolve => server.listen(0, resolve));
});
beforeEach(async () => { await clearTestDb(); admin = await makeUser('admin'); });
afterEach(() => { for (const socket of sockets.splice(0)) socket.close(); });
afterAll(async () => { await new Promise(resolve => io.close(resolve)); await stopTestDb(); });
async function socketFor(user) {
  const socket = connect('http://localhost:' + server.address().port, {
    auth: { token: tokenFor(user) }, transports: ['websocket'], reconnection: false,
  });
  sockets.push(socket);
  await once(socket, 'connect');
  return socket;
}
async function rider(kycStatus = 'approved') {
  const user = await makeUser('rider');
  await RiderProfile.create({ user, kycStatus, isOnline: kycStatus === 'approved', lastSeenAt: new Date(),
    location: { type: 'Point', coordinates: [CENTER.lng, CENTER.lat] } });
  return user;
}
async function fixture() {
  const customer = await makeCustomer();
  const restaurant = await seedRestaurant({ hours: [] });
  const item = await seedMenuItem(restaurant);
  await request(app).post('/api/v1/cart/items').set(header(customer.user))
    .send({ restaurantId: restaurant.id, menuItemId: item.id, quantity: 1 }).expect(201);
  return { customer, restaurant };
}
async function place(customer) {
  const res = await request(app).post('/api/v1/orders').set(header(customer.user))
    .send({ addressId: customer.addressId }).expect(201);
  return Order.findById(res.body.data.order.id);
}

test.each(['customer', 'restaurant_owner', 'rider'])('%s cannot call any documented admin operation', async role => {
  const user = await makeUser(role);
  for (const [path, operations] of Object.entries(swaggerDocument.paths)) {
    if (!path.startsWith('/admin/')) continue;
    for (const method of Object.keys(operations)) {
      await request(app)[method]('/api/v1' + path.replace(/\{\w+\}/g, user.id)).set(header(user)).expect(403);
    }
  }
});
test('dashboard aggregates range orders in IST and zero-fills the independent seven-day series', async () => {
  const restaurant = await seedRestaurant();
  await seedRestaurant({ status: 'pending' });
  await rider(); await rider('pending');
  const statuses = ['DELIVERED', 'DELIVERED', 'REJECTED', 'CANCELLED', 'READY'];
  const day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const start = new Date(day + 'T00:00:00+05:30');
  await Order.collection.insertMany(statuses.map((status, i) => ({ status, restaurant: restaurant._id,
    orderNo: 'test-' + i, createdAt: new Date(+start + (i === 4 ? -1 : i)), pricing: { total: 1000 + i * 100 } })));
  const { body } = await api('get', '/dashboard?from=' + day + '&to=' + day).expect(200);
  expect(body.data).toMatchObject({ ordersToday: 4, ordersInRange: 4, gmv: 2100, averageOrderValue: 1050,
    cancellations: 1, rejections: 1, activeRestaurants: 1, restaurantsPendingApproval: 1, ridersOnline: 1,
    ridersPendingApproval: 1, ordersByStatus: { DELIVERED: 2, READY: 0 } });
  expect(body.data.daily).toHaveLength(7);
  expect(body.data.daily[0].orders).toBe(0);
  expect(body.data.daily[5].orders).toBe(1);
  expect(body.data.daily[6]).toEqual({ date: day, orders: 4, gmv: 2100 });
});
test('a fee update changes the next quote and records previous and new values', async () => {
  const { customer } = await fixture();
  const quote = () => request(app).post('/api/v1/orders/quote').set(header(customer.user)).send({ addressId: customer.addressId }).expect(200);
  const before = await quote();
  for (const invalid of [{ platformFee: -1 }, { riderBasePay: 0.5 }, { defaultCommissionPct: 51 }, { unknown: 1 }, {}]) {
    await api('put', '/settings').send(invalid).expect(400);
  }
  await api('put', '/settings').send({ platformFee: 725, defaultCommissionPct: 11 }).expect(200);
  expect((await api('get', '/settings')).body.data.platformFee).toBe(725);
  expect((await quote()).body.data.pricing.total - before.body.data.pricing.total).toBe(225);
  const logs = await api('get', '/audit-logs?action=settings.update&admin=' + admin.id);
  expect(logs.body.meta.total).toBe(1);
  expect(logs.body.data[0].details).toEqual({ oldValues: { platformFee: 500, defaultCommissionPct: 20 },
    newValues: { platformFee: 725, defaultCommissionPct: 11 } });
  const restaurant = await seedRestaurant({ status: 'pending' });
  const path = '/restaurants/' + restaurant.id;
  expect((await api('patch', path + '/approve').expect(200)).body.data.commissionPct).toBe(11);
  await api('patch', path + '/commission').send({ commissionPct: 51 }).expect(400);
  await api('patch', path + '/commission').send({ commissionPct: 25 }).expect(200);
  await api('patch', path + '/suspend').expect(200);
  expect((await api('patch', path + '/unsuspend').expect(200)).body.data).toMatchObject({ status: 'approved', isOpen: false, commissionPct: 25 });
  expect((await api('get', '/audit-logs?targetId=' + restaurant.id)).body.meta.total).toBe(4);
});
test('block disconnects live socket and rejects existing token, admins are protected', async () => {
  const user = await makeUser();
  const socket = await socketFor(user);
  const disconnected = once(socket, 'disconnect');
  await api('patch', '/users/' + user.id + '/block').expect(200);
  await disconnected;
  await request(app).get('/api/v1/users/me').set(header(user)).expect(401);
  for (const account of [admin, await makeUser('admin')]) await api('patch', '/users/' + account.id + '/block').expect(403);
  await api('patch', '/users/' + user.id + '/unblock').expect(200);
  await request(app).get('/api/v1/users/me').set(header(user)).expect(200);
  expect((await api('get', '/users?role=customer&q=' + user.phone.slice(-6))).body.meta.total).toBe(1);
});
test('reassign replaces offers and releases the assigned rider, invalid preference rolls back', async () => {
  const { customer, restaurant } = await fixture();
  const order = await place(customer);
  const path = '/orders/' + order.id;
  const first = await rider(), second = await rider();
  const result = await api('post', path + '/reassign-rider').send({ riderId: first.id }).expect(200);
  const accept = user => request(app).post('/api/v1/rider/offers/' + result.body.data.deliveryId + '/accept').set(header(user));
  await accept(first).expect(200);
  await api('post', path + '/reassign-rider').send({ riderId: admin.id }).expect(409);
  expect(String((await Order.findById(order.id)).rider)).toBe(first.id);
  await api('post', path + '/reassign-rider').expect(200);
  await accept(first).expect(409);
  await accept(second).expect(200);
  const list = await api('get', '/orders').query({ restaurant: restaurant.id, rider: second.id, customerPhone: customer.user.phone,
    orderNo: order.orderNo, status: 'PLACED', limit: 1 }).expect(200);
  expect(list.body.meta.total).toBe(1);
  expect((await api('get', path)).body.data.rider.id).toBe(second.id);
  await Order.updateOne({ _id: order.id }, { status: 'PICKED_UP' });
  await api('post', path + '/reassign-rider').expect(409);
  const owner = await User.findById(restaurant.owner);
  const clients = await Promise.all([customer.user, owner, second].map(socketFor));
  const events = clients.map(client => once(client, 'order:cancelled'));
  const cancelled = await api('post', path + '/cancel').send({ reason: 'Support requested cancellation' }).expect(200);
  expect(cancelled.body.data.timeline.at(-1)).toMatchObject({ by: 'admin', status: 'CANCELLED' });
  expect(cancelled.body.data.cancelledBy).toBe('admin');
  expect((await Promise.all(events)).every(([event]) => event.orderId === order.id)).toBe(true);
  expect((await Delivery.findOne({ order: order.id })).status).toBe('cancelled');
  expect((await Order.findById(order.id)).rider).toBeNull();
  await api('post', path + '/cancel').send({ reason: 'Repeat cancellation' }).expect(409);
  expect((await api('get', '/audit-logs?targetId=' + order.id)).body.meta.total).toBe(3);
});

test('audit insert failure rolls back settings and a user block', async () => {
  const user = await makeUser();
  const failure = Object.assign(new Error('Audit insert failed'), { statusCode: 503 });
  const mock = jest.spyOn(AuditLog, 'create').mockRejectedValue(failure);
  const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    await api('put', '/settings').send({ platformFee: 600 }).expect(503);
    await api('patch', '/users/' + user.id + '/block').expect(503);
  } finally {
    mock.mockRestore();
    quiet.mockRestore();
  }
  expect((await api('get', '/settings')).body.data.platformFee).toBe(500);
  expect((await User.findById(user.id)).isActive).toBe(true);
});
test('cancel closes a pending offer and concurrent admins cannot reserve one rider twice', async () => {
  const first = await fixture(), second = await fixture();
  const orders = await Promise.all([place(first.customer), place(second.customer)]);
  const preferred = await rider();
  const responses = await Promise.all(orders.map(o => api('post', '/orders/' + o.id + '/reassign-rider').send({ riderId: preferred.id })));
  expect(responses.map(r => r.status).sort()).toEqual([200, 409]);
  const index = responses.findIndex(r => r.status === 200);
  const order = orders[index];
  const socket = await socketFor(preferred);
  const notification = once(socket, 'order:cancelled');
  await api('post', '/orders/' + order.id + '/cancel').send({ reason: 'Restaurant closed' }).expect(200);
  expect((await notification)[0].orderId).toBe(order.id);
  const delivery = await Delivery.findOne({ order: order.id });
  expect(delivery.offers.map(o => o.response)).toEqual(['expired']);
  expect(await Delivery.countDocuments({ order: orders[1 - index].id })).toBe(0);
});
