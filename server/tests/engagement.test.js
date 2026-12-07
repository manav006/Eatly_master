import http from 'node:http';
import request from 'supertest';
import { io as ioClient } from 'socket.io-client';
import app from '../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from './db.js';
import { Order } from '../src/modules/orders/model.js';
import { Restaurant } from '../src/modules/restaurants/model.js';
import { MenuItem } from '../src/modules/menu/model.js';
import { User } from '../src/modules/users/model.js';
import { RiderProfile } from '../src/modules/delivery/model.js';
import { Review } from '../src/modules/reviews/model.js';
import { Notification } from '../src/modules/notifications/model.js';
import { AuditLog } from '../src/modules/admin/transaction.js';
import { initSocket } from '../src/realtime/socket.js';
import { Setting } from '../src/modules/settings/model.js';
import {
  CENTER,
  makeCustomer,
  makeUser,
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

let orderCounter = 0;

async function deliveredOrder({ customer, restaurant, item, rider = null, deliveredAt = new Date(), status = 'DELIVERED' }) {
  orderCounter += 1;
  return Order.create({
    orderNo: `TEST-ENG-${orderCounter}`,
    customer: customer.user._id,
    restaurant: restaurant._id,
    rider: rider?._id || null,
    status,
    addressSnapshot: {
      label: 'Home',
      line1: '101 Riverdale',
      city: 'Vadodara',
      pincode: '390001',
      location: { type: 'Point', coordinates: [CENTER.lng, CENTER.lat] },
    },
    items: [
      {
        menuItem: item._id,
        name: item.name,
        variantName: null,
        addons: [],
        unitPrice: item.price,
        quantity: 1,
        lineTotal: item.price,
      },
    ],
    pricing: {
      subtotal: item.price,
      discount: 0,
      deliveryFee: 2500,
      packagingFee: 2000,
      platformFee: 500,
      taxes: Math.round(item.price * 0.05),
      total: item.price + 5000 + Math.round(item.price * 0.05),
    },
    cashToCollect: item.price + 5000,
    placedAt: deliveredAt,
    deliveredAt: status === 'DELIVERED' ? deliveredAt : null,
    deliveryOtp: '1234',
  });
}

async function reviewSetup() {
  const customer = await makeCustomer();
  customer.user.name = 'Asha Customer';
  await customer.user.save();
  const restaurant = await seedRestaurant();
  const item = await seedMenuItem(restaurant, { price: 20000 });
  const owner = await User.findById(restaurant.owner);
  return { customer, restaurant, item, owner, ownerToken: tokenFor(owner) };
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

describe('reviews', () => {
  test('only the order owner can review, only after delivery and only once', async () => {
    const { customer, restaurant, item } = await reviewSetup();
    const placed = await deliveredOrder({ customer, restaurant, item, status: 'PLACED' });

    const notDelivered = await request(app)
      .post(`${API}/orders/${placed.id}/review`)
      .set(auth(customer.token))
      .send({ restaurantRating: 5 });
    expect(notDelivered.status).toBe(400);
    expect(notDelivered.body.error.code).toBe('REVIEW_NOT_ALLOWED');

    const delivered = await deliveredOrder({ customer, restaurant, item });
    const other = await makeCustomer();
    const stranger = await request(app)
      .post(`${API}/orders/${delivered.id}/review`)
      .set(auth(other.token))
      .send({ restaurantRating: 5 });
    expect(stranger.status).toBe(404);

    const first = await request(app)
      .post(`${API}/orders/${delivered.id}/review`)
      .set(auth(customer.token))
      .send({ restaurantRating: 4 });
    expect(first.status).toBe(201);
    expect(first.body.data.restaurantRating).toBe(4);

    const twice = await request(app)
      .post(`${API}/orders/${delivered.id}/review`)
      .set(auth(customer.token))
      .send({ restaurantRating: 5 });
    expect(twice.status).toBe(409);
    expect(twice.body.error.code).toBe('REVIEW_EXISTS');
  });

  test('rejects ratings outside 1-5 and a rider rating when there was no rider', async () => {
    const { customer, restaurant, item } = await reviewSetup();
    const order = await deliveredOrder({ customer, restaurant, item });

    const zero = await request(app)
      .post(`${API}/orders/${order.id}/review`)
      .set(auth(customer.token))
      .send({ restaurantRating: 0 });
    expect(zero.status).toBe(400);

    const six = await request(app)
      .post(`${API}/orders/${order.id}/review`)
      .set(auth(customer.token))
      .send({ restaurantRating: 6 });
    expect(six.status).toBe(400);

    const noRider = await request(app)
      .post(`${API}/orders/${order.id}/review`)
      .set(auth(customer.token))
      .send({ restaurantRating: 5, riderRating: 5 });
    expect(noRider.status).toBe(400);
    expect(noRider.body.error.code).toBe('NO_RIDER');
  });

  test('rejects a review after the review window', async () => {
    const { customer, restaurant, item } = await reviewSetup();
    await Setting.create({ key: 'reviewWindowDays', value: 2 });
    const old = await deliveredOrder({
      customer,
      restaurant,
      item,
      deliveredAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    });

    const res = await request(app)
      .post(`${API}/orders/${old.id}/review`)
      .set(auth(customer.token))
      .send({ restaurantRating: 5 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('REVIEW_WINDOW_CLOSED');
  });

  test('sanitises the comment and keeps restaurant and rider averages correct', async () => {
    const { customer, restaurant, item } = await reviewSetup();
    const riderUser = await makeUser('rider');
    await RiderProfile.create({ user: riderUser._id, kycStatus: 'approved' });
    const order = await deliveredOrder({ customer, restaurant, item, rider: riderUser });

    const res = await request(app)
      .post(`${API}/orders/${order.id}/review`)
      .set(auth(customer.token))
      .send({
        restaurantRating: 4,
        riderRating: 5,
        comment: '<b>Great</b><script>alert(1)</script> &amp; fresh',
      });
    expect(res.status).toBe(201);
    expect(res.body.data.comment).not.toContain('<');
    expect(res.body.data.comment).toContain('Great');
    expect(res.body.data.comment).toContain('& fresh');

    const savedRestaurant = await Restaurant.findById(restaurant._id);
    expect(savedRestaurant.ratingCount).toBe(1);
    expect(savedRestaurant.ratingAvg).toBe(4);

    const riderProfile = await RiderProfile.findOne({ user: riderUser._id });
    expect(riderProfile.ratingCount).toBe(1);
    expect(riderProfile.ratingAvg).toBe(5);

    const riderMe = await request(app)
      .get(`${API}/rider/me`)
      .set(auth(tokenFor(riderUser)));
    expect(riderMe.body.data.ratingAvg).toBe(5);
    expect(riderMe.body.data.ratingCount).toBe(1);

    // A second review moves the average to 4.5.
    const second = await deliveredOrder({ customer, restaurant, item });
    await request(app)
      .post(`${API}/orders/${second.id}/review`)
      .set(auth(customer.token))
      .send({ restaurantRating: 5 });
    const updated = await Restaurant.findById(restaurant._id);
    expect(updated.ratingCount).toBe(2);
    expect(updated.ratingAvg).toBe(4.5);
  });

  test('public list hides hidden reviews and never exposes phone or email', async () => {
    const { customer, restaurant, item } = await reviewSetup();
    const order = await deliveredOrder({ customer, restaurant, item });
    const created = await request(app)
      .post(`${API}/orders/${order.id}/review`)
      .set(auth(customer.token))
      .send({ restaurantRating: 5, comment: 'Lovely food' });
    expect(created.status).toBe(201);

    const publicList = await request(app).get(`${API}/restaurants/${restaurant._id}/reviews`);
    expect(publicList.status).toBe(200);
    expect(publicList.body.data).toHaveLength(1);
    expect(publicList.body.data[0].customerName).toBe('Asha C.');
    const json = JSON.stringify(publicList.body);
    expect(json).not.toContain(customer.user.phone);
    expect(json).not.toContain(customer.user.email);

    await Review.updateOne({ order: order._id }, { $set: { isHidden: true } });
    const hidden = await request(app).get(`${API}/restaurants/${restaurant._id}/reviews`);
    expect(hidden.body.data).toHaveLength(0);
  });

  test('restaurant reply works only for the own restaurant and is editable', async () => {
    const { customer, restaurant, item, ownerToken } = await reviewSetup();
    const order = await deliveredOrder({ customer, restaurant, item });
    const created = await request(app)
      .post(`${API}/orders/${order.id}/review`)
      .set(auth(customer.token))
      .send({ restaurantRating: 5 });
    const reviewId = created.body.data.id;

    const other = await seedRestaurant();
    const otherOwner = await User.findById(other.owner);

    const foreign = await request(app)
      .post(`${API}/restaurant-portal/reviews/${reviewId}/reply`)
      .set(auth(tokenFor(otherOwner)))
      .send({ reply: 'Not my review' });
    expect(foreign.status).toBe(404);

    const first = await request(app)
      .post(`${API}/restaurant-portal/reviews/${reviewId}/reply`)
      .set(auth(ownerToken))
      .send({ reply: 'Thank you!' });
    expect(first.status).toBe(200);
    expect(first.body.data.restaurantReply).toBe('Thank you!');

    const edited = await request(app)
      .post(`${API}/restaurant-portal/reviews/${reviewId}/reply`)
      .set(auth(ownerToken))
      .send({ reply: 'Thank you, see you again!' });
    expect(edited.body.data.restaurantReply).toBe('Thank you, see you again!');

    const portal = await request(app)
      .get(`${API}/restaurant-portal/reviews`)
      .set(auth(ownerToken));
    expect(portal.status).toBe(200);
    expect(portal.body.data.summary.ratingCount).toBe(1);
    expect(portal.body.data.items[0].restaurantReply).toBe('Thank you, see you again!');
  });

  test('admin hide and unhide adjust averages, write an audit entry and reject non-admins', async () => {
    const { customer, restaurant, item } = await reviewSetup();
    const order = await deliveredOrder({ customer, restaurant, item });
    const created = await request(app)
      .post(`${API}/orders/${order.id}/review`)
      .set(auth(customer.token))
      .send({ restaurantRating: 5 });
    const reviewId = created.body.data.id;

    const admin = await makeUser('admin');
    const adminToken = tokenFor(admin);

    const denied = await request(app)
      .patch(`${API}/admin/reviews/${reviewId}/hide`)
      .set(auth(customer.token));
    expect(denied.status).toBe(403);

    const hide = await request(app)
      .patch(`${API}/admin/reviews/${reviewId}/hide`)
      .set(auth(adminToken));
    expect(hide.status).toBe(200);
    expect(hide.body.data.isHidden).toBe(true);
    let stats = await Restaurant.findById(restaurant._id);
    expect(stats.ratingCount).toBe(0);
    expect(stats.ratingAvg).toBe(0);

    const audit = await AuditLog.findOne({ action: 'review.hide' });
    expect(audit).toBeTruthy();

    const list = await request(app)
      .get(`${API}/admin/reviews?hidden=true`)
      .set(auth(adminToken));
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);

    const unhide = await request(app)
      .patch(`${API}/admin/reviews/${reviewId}/unhide`)
      .set(auth(adminToken));
    expect(unhide.status).toBe(200);
    expect(unhide.body.data.isHidden).toBe(false);
    stats = await Restaurant.findById(restaurant._id);
    expect(stats.ratingCount).toBe(1);
    expect(stats.ratingAvg).toBe(5);
  });
});

describe('favourites', () => {
  test('add and remove are idempotent, unapproved restaurants are excluded', async () => {
    const customer = await makeCustomer();
    const restaurant = await seedRestaurant();

    for (let i = 0; i < 2; i += 1) {
      const res = await request(app)
        .post(`${API}/favorites/${restaurant._id}`)
        .set(auth(customer.token));
      expect(res.status).toBe(200);
      expect(res.body.data.isFavorite).toBe(true);
    }
    let user = await User.findById(customer.user._id);
    expect(user.favorites).toHaveLength(1);

    const list = await request(app)
      .get(`${API}/favorites?lat=${CENTER.lat}&lng=${CENTER.lng}`)
      .set(auth(customer.token));
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].isFavorite).toBe(true);
    expect(list.body.data[0].distanceKm).toBe(0);
    expect(list.body.data[0].isOpen).toBe(true);

    await Restaurant.updateOne({ _id: restaurant._id }, { $set: { status: 'suspended' } });
    const afterSuspend = await request(app)
      .get(`${API}/favorites`)
      .set(auth(customer.token));
    expect(afterSuspend.body.data).toHaveLength(0);

    const unapproved = await request(app)
      .post(`${API}/favorites/${restaurant._id}`)
      .set(auth(customer.token));
    expect(unapproved.status).toBe(404);

    for (let i = 0; i < 2; i += 1) {
      const res = await request(app)
        .delete(`${API}/favorites/${restaurant._id}`)
        .set(auth(customer.token));
      expect(res.status).toBe(200);
      expect(res.body.data.isFavorite).toBe(false);
    }
    user = await User.findById(customer.user._id);
    expect(user.favorites).toHaveLength(0);
  });

  test('restaurant list and detail return isFavorite for a logged-in caller', async () => {
    const customer = await makeCustomer();
    const restaurant = await seedRestaurant();
    await request(app).post(`${API}/favorites/${restaurant._id}`).set(auth(customer.token));

    const list = await request(app)
      .get(`${API}/restaurants?lat=${CENTER.lat}&lng=${CENTER.lng}`)
      .set(auth(customer.token));
    expect(list.body.data[0].isFavorite).toBe(true);

    const detail = await request(app)
      .get(`${API}/restaurants/${restaurant._id}`)
      .set(auth(customer.token));
    expect(detail.body.data.isFavorite).toBe(true);

    const guest = await request(app).get(`${API}/restaurants/${restaurant._id}`);
    expect(guest.status).toBe(200);
    expect(guest.body.data.isFavorite).toBeUndefined();
  });
});

describe('reorder', () => {
  async function reorderSetup() {
    const customer = await makeCustomer();
    const restaurant = await seedRestaurant();
    const item = await seedMenuItem(restaurant, {
      price: 10000,
      variants: [{ name: 'Half', price: 7000 }, { name: 'Full', price: 10000 }],
      addonGroups: [
        { name: 'Extras', minSelect: 0, maxSelect: 2, addons: [{ name: 'Cheese', price: 2000 }] },
      ],
    });
    const order = await deliveredOrder({ customer, restaurant, item });
    // Make the snapshot look like it was bought with a variant and an add-on.
    await Order.updateOne(
      { _id: order._id },
      {
        $set: {
          'items.0.variantName': 'Half',
          'items.0.addons': [{ name: 'Cheese', price: 2000 }],
          'items.0.unitPrice': 9000,
          'items.0.lineTotal': 9000,
        },
      }
    );
    return { customer, restaurant, item, order };
  }

  test('reports price changes and skipped unavailable items from the current menu', async () => {
    const { customer, item, order } = await reorderSetup();

    await MenuItem.updateOne(
      { _id: item._id, 'variants.name': 'Half' },
      { $set: { 'variants.$.price': 8000 } }
    );
    const changed = await request(app)
      .post(`${API}/orders/${order.id}/reorder`)
      .set(auth(customer.token))
      .send({});
    expect(changed.status).toBe(200);
    expect(changed.body.data.warnings.changedPrices).toHaveLength(1);
    expect(changed.body.data.warnings.changedPrices[0]).toMatchObject({
      oldPrice: 9000,
      newPrice: 10000,
    });
    expect(changed.body.data.cart.items[0].variant.name).toBe('Half');
    expect(changed.body.data.cart.items[0].addons).toHaveLength(1);

    await request(app).post(`${API}/cart/clear`).set(auth(customer.token));
    await MenuItem.updateOne({ _id: item._id }, { $set: { isAvailable: false } });
    const skipped = await request(app)
      .post(`${API}/orders/${order.id}/reorder`)
      .set(auth(customer.token))
      .send({});
    expect(skipped.status).toBe(200);
    expect(skipped.body.data.warnings.skippedItems).toContain(item.name);
    expect(skipped.body.data.cart).toBeNull();
  });

  test('drops a variant or add-on that no longer exists', async () => {
    const { customer, item, order } = await reorderSetup();
    await MenuItem.updateOne(
      { _id: item._id },
      { $set: { variants: [], addonGroups: [] } }
    );

    const res = await request(app)
      .post(`${API}/orders/${order.id}/reorder`)
      .set(auth(customer.token))
      .send({});
    expect(res.status).toBe(200);
    expect(res.body.data.cart.items[0].variant).toBeNull();
    expect(res.body.data.cart.items[0].addons).toHaveLength(0);
  });

  test('asks to replace another restaurant cart unless replace=true', async () => {
    const { customer, order } = await reorderSetup();
    const otherRestaurant = await seedRestaurant();
    const otherItem = await seedMenuItem(otherRestaurant, { price: 5000 });
    await request(app)
      .post(`${API}/cart/items`)
      .set(auth(customer.token))
      .send({
        restaurantId: String(otherRestaurant._id),
        menuItemId: String(otherItem._id),
        quantity: 1,
      });

    const conflict = await request(app)
      .post(`${API}/orders/${order.id}/reorder`)
      .set(auth(customer.token))
      .send({});
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe('CART_RESTAURANT_MISMATCH');

    const replaced = await request(app)
      .post(`${API}/orders/${order.id}/reorder`)
      .set(auth(customer.token))
      .send({ replace: true });
    expect(replaced.status).toBe(200);
    expect(replaced.body.data.cart.restaurant.id).toBe(String(order.restaurant));
  });

  test('cannot reorder another customer order', async () => {
    const { order } = await reorderSetup();
    const other = await makeCustomer();
    const res = await request(app)
      .post(`${API}/orders/${order.id}/reorder`)
      .set(auth(other.token))
      .send({});
    expect(res.status).toBe(404);
  });
});

async function placeOrderThroughApi(customer, restaurant, item) {
  await request(app)
    .post(`${API}/cart/items`)
    .set(auth(customer.token))
    .send({
      restaurantId: String(restaurant._id),
      menuItemId: String(item._id),
      quantity: 1,
    });
  const res = await request(app)
    .post(`${API}/orders`)
    .set(auth(customer.token))
    .send({ addressId: customer.addressId });
  return res.body.data.order;
}

describe('notifications', () => {
  test('are created on order events, scoped to the right user and can be marked read', async () => {
    const customer = await makeCustomer();
    const restaurant = await seedRestaurant();
    const item = await seedMenuItem(restaurant, { price: 15000 });
    const owner = await User.findById(restaurant.owner);
    const ownerToken = tokenFor(owner);

    const order = await placeOrderThroughApi(customer, restaurant, item);
    expect(order.id).toBeTruthy();

    const ownerList = await request(app).get(`${API}/notifications`).set(auth(ownerToken));
    expect(ownerList.status).toBe(200);
    expect(ownerList.body.data).toHaveLength(1);
    expect(ownerList.body.data[0].type).toBe('new_order');
    expect(ownerList.body.data[0].data.orderId).toBe(order.id);

    const customerBefore = await request(app)
      .get(`${API}/notifications`)
      .set(auth(customer.token));
    expect(customerBefore.body.data).toHaveLength(0);

    await request(app)
      .post(`${API}/restaurant-portal/orders/${order.id}/accept`)
      .set(auth(ownerToken))
      .send({ prepTimeMin: 15 });

    const customerList = await request(app)
      .get(`${API}/notifications`)
      .set(auth(customer.token));
    expect(customerList.body.data).toHaveLength(1);
    expect(customerList.body.data[0].type).toBe('order_accepted');
    expect(customerList.body.data[0].body).toContain('15');

    const unread = await request(app)
      .get(`${API}/notifications/unread-count`)
      .set(auth(customer.token));
    expect(unread.body.data.count).toBe(1);

    const notificationId = customerList.body.data[0].id;
    const stranger = await makeCustomer();
    const denied = await request(app)
      .patch(`${API}/notifications/${notificationId}/read`)
      .set(auth(stranger.token));
    expect(denied.status).toBe(404);

    const read = await request(app)
      .patch(`${API}/notifications/${notificationId}/read`)
      .set(auth(customer.token));
    expect(read.status).toBe(200);
    expect(read.body.data.isRead).toBe(true);

    const after = await request(app)
      .get(`${API}/notifications/unread-count`)
      .set(auth(customer.token));
    expect(after.body.data.count).toBe(0);

    await request(app)
      .post(`${API}/restaurant-portal/orders/${order.id}/preparing`)
      .set(auth(ownerToken));
    const readAll = await request(app)
      .post(`${API}/notifications/read-all`)
      .set(auth(customer.token));
    expect(readAll.status).toBe(200);
    expect(readAll.body.data.updated).toBe(1);
    const finalCount = await request(app)
      .get(`${API}/notifications/unread-count`)
      .set(auth(customer.token));
    expect(finalCount.body.data.count).toBe(0);
  });
});

describe('invoice', () => {
  test('only delivered orders, only the customer, restaurant owner or admin, never private data', async () => {
    const customer = await makeCustomer();
    customer.user.phone = '+919111111111';
    await customer.user.save();
    const restaurant = await seedRestaurant({
      documents: [
        {
          type: 'fssai',
          number: '12345678901234',
          verified: true,
          publicId: 'private-document-id',
          fileUrl: 'https://private.example/file.pdf',
        },
      ],
      bank: { holderName: 'Owner', accountNoEncrypted: 'encrypted-account', ifsc: 'SBIN0001234' },
    });
    const item = await seedMenuItem(restaurant, { price: 20000 });
    const owner = await User.findById(restaurant.owner);
    const admin = await makeUser('admin');
    const order = await deliveredOrder({ customer, restaurant, item });

    const res = await request(app)
      .get(`${API}/orders/${order.id}/invoice`)
      .set(auth(customer.token));
    expect(res.status).toBe(200);
    expect(res.body.data.invoiceNo).toBe(`INV-${order.orderNo}`);
    expect(res.body.data.restaurant.fssaiNo).toBe('12345678901234');
    expect(res.body.data.payment).toBe('Cash on delivery');
    expect(res.body.data.pricing.total).toBe(order.pricing.total);
    expect(res.body.data.items).toHaveLength(1);

    const json = JSON.stringify(res.body);
    expect(json).not.toContain('encrypted-account');
    expect(json).not.toContain('private-document-id');
    expect(json).not.toContain('private.example');
    expect(json).not.toContain(customer.user.phone);

    const asOwner = await request(app)
      .get(`${API}/orders/${order.id}/invoice`)
      .set(auth(tokenFor(owner)));
    expect(asOwner.status).toBe(200);

    const asAdmin = await request(app)
      .get(`${API}/orders/${order.id}/invoice`)
      .set(auth(tokenFor(admin)));
    expect(asAdmin.status).toBe(200);

    const other = await makeCustomer();
    const asOther = await request(app)
      .get(`${API}/orders/${order.id}/invoice`)
      .set(auth(other.token));
    expect(asOther.status).toBe(404);

    const pending = await deliveredOrder({ customer, restaurant, item, status: 'PLACED' });
    const notDelivered = await request(app)
      .get(`${API}/orders/${pending.id}/invoice`)
      .set(auth(customer.token));
    expect(notDelivered.status).toBe(409);
    expect(notDelivered.body.error.code).toBe('INVOICE_NOT_AVAILABLE');
  });
});

describe('notification socket event', () => {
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
      auth: { token },
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
    });
    clients.push(socket);
    return socket;
  }

  test('notification:new is delivered to the user room', async () => {
    const customer = await makeCustomer();
    const restaurant = await seedRestaurant();
    const item = await seedMenuItem(restaurant, { price: 12000 });
    const owner = await User.findById(restaurant.owner);

    const socket = connect(tokenFor(owner));
    await waitFor(socket, 'connect');
    await new Promise((resolve) => setTimeout(resolve, 200));
    const event = waitFor(socket, 'notification:new');

    await placeOrderThroughApi(customer, restaurant, item);
    const notification = await event;
    expect(notification.type).toBe('new_order');
    expect(notification.title).toContain('New order');
  });
});

