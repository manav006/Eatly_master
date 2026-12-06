import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from './db.js';
import { CENTER, makeUser, makeCustomer, seedRestaurant, tokenFor } from './helpers/phase4.js';
import { Order } from '../src/modules/orders/model.js';
import { Delivery, RiderProfile } from '../src/modules/delivery/model.js';
import { Coupon } from '../src/modules/coupons/model.js';
import { Payout, RiderDeposit } from '../src/modules/payouts/model.js';
import { AuditLog } from '../src/modules/admin/transaction.js';

const base = '/api/v1/admin';
let admin;
const header = (user) => ({ Authorization: 'Bearer ' + tokenFor(user) });
const api = (method, path, actor = admin) => request(app)[method](base + path).set(header(actor));
const publicApi = (path) => request(app).get(path);

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(async () => {
  await clearTestDb();
  admin = await makeUser('admin');
});

async function rider({ cashInHand = 0, kycStatus = 'approved' } = {}) {
  const user = await makeUser('rider');
  const profile = await RiderProfile.create({
    user: user._id,
    kycStatus,
    isOnline: false,
    location: { type: 'Point', coordinates: [CENTER.lng, CENTER.lat] },
    cashInHand,
  });
  return { user, profile };
}

let orderCounter = 0;
async function deliveredOrder({ restaurant, customer, riderUser = null, subtotal = 10000, discount = 0, cashToCollect = 12000, deliveredAt = new Date() }) {
  orderCounter += 1;
  return Order.create({
    orderNo: `TEST-${orderCounter}-${Date.now()}`,
    customer: customer.user._id,
    restaurant: restaurant._id,
    rider: riderUser,
    status: 'DELIVERED',
    addressSnapshot: {
      label: 'Home',
      line1: '1 Test Street',
      city: 'Vadodara',
      pincode: '390001',
      location: { type: 'Point', coordinates: [CENTER.lng, CENTER.lat] },
    },
    items: [
      {
        menuItem: new mongoose.Types.ObjectId(),
        name: 'Test dish',
        unitPrice: subtotal,
        quantity: 1,
        lineTotal: subtotal,
      },
    ],
    pricing: {
      subtotal,
      discount,
      deliveryFee: 2500,
      packagingFee: 2000,
      platformFee: 500,
      taxes: 500,
      total: subtotal - discount + 5500,
    },
    cashToCollect,
    placedAt: deliveredAt,
    acceptedAt: deliveredAt,
    readyAt: deliveredAt,
    pickedUpAt: deliveredAt,
    deliveredAt,
    timeline: [{ status: 'DELIVERED', by: 'rider', at: deliveredAt }],
  });
}

describe('coupons', () => {
  test('rules, duplicate code, usage count and deactivate-if-used on delete', async () => {
    const created = await api('post', '/coupons')
      .send({ code: 'save10', type: 'percent', value: 10, minOrder: 10000 })
      .expect(200);
    expect(created.body.data).toMatchObject({ code: 'SAVE10', type: 'percent', value: 10, usedCount: 0 });

    const duplicate = await api('post', '/coupons').send({ code: 'Save10', type: 'flat', value: 5000 }).expect(409);
    expect(duplicate.body.error.code).toBe('COUPON_EXISTS');

    for (const invalid of [
      { code: 'BAD1', type: 'percent', value: 150 },
      { code: 'BAD2', type: 'percent', value: 10, validFrom: '2026-12-10', validTo: '2026-12-01' },
      { code: 'BAD3', type: 'unknown', value: 10 },
      { code: 'X', type: 'flat', value: 10 },
    ]) {
      await api('post', '/coupons').send(invalid).expect(400);
    }

    const unused = (await api('post', '/coupons').send({ code: 'UNUSED', type: 'flat', value: 500 }).expect(200)).body.data;
    const unusedDelete = await api('delete', `/coupons/${unused.id}`).expect(200);
    expect(unusedDelete.body.data).toEqual({ deactivated: false, deleted: true });
    expect(await Coupon.findById(unused.id)).toBeNull();

    const coupon = created.body.data;
    const restaurant = await seedRestaurant();
    const customer = await makeCustomer();
    await deliveredOrder({ restaurant, customer, deliveredAt: new Date() });

    const usedOrder = await Order.findOne().sort({ createdAt: -1 });
    usedOrder.coupon = coupon.id;
    await usedOrder.save();

    const list = await api('get', '/coupons?q=save').expect(200);
    expect(list.body.data[0].usedCount).toBe(1);

    const usedDelete = await api('delete', `/coupons/${coupon.id}`).expect(200);
    expect(usedDelete.body.data.deactivated).toBe(true);
    expect(usedDelete.body.data.coupon.isActive).toBe(false);
    expect(await Coupon.findById(coupon.id)).not.toBeNull();

    const logs = await AuditLog.find({ targetType: 'coupon' }).lean();
    expect(logs.length).toBeGreaterThanOrEqual(3);
    expect(logs.some((log) => log.targetId === String(coupon.id))).toBe(true);
  });
});

describe('banners and the public home feed', () => {
  test('only active banners inside their date window are returned by /home', async () => {
    const now = Date.now();
    const make = (body) => api('post', '/banners').send({ imageUrl: 'https://example.com/banner.jpg', ...body }).expect(200);

    const active = (await make({ title: 'Welcome offer', sortOrder: 2 })).body.data;
    await make({ title: 'Expired', endsAt: new Date(now - 86400000).toISOString() });
    await make({ title: 'Future', startsAt: new Date(now + 86400000).toISOString() });
    await make({ title: 'Switched off', isActive: false });
    await make({ title: 'Second active', sortOrder: 1 });

    const home = await publicApi('/api/v1/home?lat=22.3&lng=73.36').expect(200);
    const titles = home.body.data.banners.map((banner) => banner.title);
    expect(titles).toEqual(['Second active', 'Welcome offer']);
    expect(home.body.data.banners[1].id).toBe(String(active.id));

    await api('patch', `/banners/${active.id}`).send({ isActive: false }).expect(200);
    const after = await publicApi('/api/v1/home?lat=22.3&lng=73.36').expect(200);
    expect(after.body.data.banners.map((banner) => banner.title)).toEqual(['Second active']);

    const invalid = await api('post', '/banners').send({
      title: 'Bad link',
      imageUrl: 'https://example.com/x.jpg',
      linkType: 'restaurant',
      linkTarget: 'not-an-id',
    }).expect(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('rider cash deposits', () => {
  test('a deposit lowers cash in hand and never below zero', async () => {
    const sam = await rider({ cashInHand: 5000 });

    const first = await api('post', `/riders/${sam.profile.id}/cash-deposit`)
      .send({ amount: 3000, reference: 'UPI-1', note: 'Handed in at office' })
      .expect(200);
    expect(first.body.data.cashInHand).toBe(2000);
    expect(first.body.data.deposit.amount).toBe(3000);

    const tooMuch = await api('post', `/riders/${sam.profile.id}/cash-deposit`)
      .send({ amount: 3000 })
      .expect(409);
    expect(tooMuch.body.error.code).toBe('INSUFFICIENT_CASH_IN_HAND');

    await api('post', `/riders/${sam.profile.id}/cash-deposit`).send({ amount: 0 }).expect(400);

    const profile = await RiderProfile.findById(sam.profile.id);
    expect(profile.cashInHand).toBe(2000);
    expect(await RiderDeposit.countDocuments({ rider: sam.user._id })).toBe(1);

    const ledger = await api('get', `/riders/${sam.profile.id}/cash-ledger`).expect(200);
    expect(ledger.body.data.rider.cashInHand).toBe(2000);
    expect(ledger.body.data.entries[0]).toMatchObject({ type: 'deposit', amount: -3000 });
    expect(ledger.body.data.totals).toEqual({ collected: 0, deposited: 3000 });

    const log = await AuditLog.findOne({ targetType: 'rider', action: 'rider.cash-deposit' }).lean();
    expect(log.targetId).toBe(String(sam.profile.id));
  });
});

describe('payouts', () => {
  const period = () => ({
    periodStart: new Date(Date.now() - 7 * 86400000).toISOString(),
    periodEnd: new Date(Date.now() + 60000).toISOString(),
  });

  test('restaurant payout math, idempotent generation and no order paid twice', async () => {
    const restaurant = await seedRestaurant({ commissionPct: 20 });
    const other = await seedRestaurant({ commissionPct: 10 });
    const customer = await makeCustomer();
    const first = await deliveredOrder({ restaurant, customer, subtotal: 10000, discount: 1000, cashToCollect: 14000 });
    const second = await deliveredOrder({ restaurant, customer, subtotal: 20000, discount: 0 });
    const third = await deliveredOrder({ restaurant: other, customer, subtotal: 5000 });

    const generated = await api('post', '/payouts/generate').send({ partyType: 'restaurant', ...period() }).expect(200);
    expect(generated.body.data).toHaveLength(2);

    const main = generated.body.data.find((payout) => payout.party === String(restaurant._id));
    // gross = (10000 - 1000) + 20000 = 29000; commission 20% = 5800; net = 23200
    expect(main).toMatchObject({ partyType: 'restaurant', gross: 29000, commission: 5800, net: 23200, ordersCount: 2 });

    const smallPayout = generated.body.data.find((payout) => payout.party === String(other._id));
    expect(smallPayout).toMatchObject({ gross: 5000, commission: 500, net: 4500 });

    const again = await api('post', '/payouts/generate').send({ partyType: 'restaurant', ...period() }).expect(200);
    expect(again.body.data).toHaveLength(0);

    const payouts = await Payout.find({ partyType: 'restaurant' }).lean();
    const parties = new Set();
    for (const order of [first, second, third]) {
      const fresh = await Order.findById(order._id);
      expect(fresh.payoutId).toBeTruthy();
      const holders = payouts.filter((payout) => String(payout._id) === String(fresh.payoutId));
      expect(holders).toHaveLength(1);
      parties.add(String(holders[0].party));
    }
    expect(parties).toEqual(new Set([String(restaurant._id), String(other._id)]));
  });

  test('rider payout sums delivery earnings and mark-paid works once', async () => {
    const sam = await rider();
    const restaurant = await seedRestaurant();
    const customer = await makeCustomer();
    const order = await deliveredOrder({ restaurant, customer, riderUser: sam.user._id });

    await Delivery.create({
      order: order._id,
      rider: sam.user._id,
      status: 'delivered',
      deliveredAt: new Date(),
      earning: 2600,
      distanceKm: 1,
    });
    const secondOrder = await deliveredOrder({ restaurant, customer, riderUser: sam.user._id });
    await Delivery.create({
      order: secondOrder._id,
      rider: sam.user._id,
      status: 'delivered',
      deliveredAt: new Date(),
      earning: 3200,
      distanceKm: 2,
    });

    const generated = await api('post', '/payouts/generate').send({ partyType: 'rider', ...period() }).expect(200);
    expect(generated.body.data).toHaveLength(1);
    const payout = generated.body.data[0];
    expect(payout).toMatchObject({ partyType: 'rider', party: String(sam.user._id), gross: 5800, commission: 0, net: 5800, ordersCount: 2 });

    const detail = await api('get', `/payouts/${payout.id}`).expect(200);
    expect(detail.body.data.payout.net).toBe(5800);
    expect(detail.body.data.orders).toHaveLength(2);

    const paid = await api('patch', `/payouts/${payout.id}/mark-paid`)
      .send({ reference: 'BANK-123', note: 'Paid by UPI' })
      .expect(200);
    expect(paid.body.data).toMatchObject({ status: 'paid', reference: 'BANK-123' });
    expect(paid.body.data.paidAt).toBeTruthy();

    const repeat = await api('patch', `/payouts/${payout.id}/mark-paid`).send({}).expect(409);
    expect(repeat.body.error.code).toBe('PAYOUT_ALREADY_PAID');

    const logs = await AuditLog.find({ targetType: 'payout' }).lean();
    expect(logs.some((log) => log.action === 'payout.generate')).toBe(true);
    expect(logs.some((log) => log.action === 'payout.mark-paid')).toBe(true);
  });
});

describe('reports and CSV', () => {
  test('CSV escapes commas, quotes and newlines', async () => {
    const restaurant = await seedRestaurant({ name: 'Dosa, "King"' });
    const customer = await makeCustomer();
    await deliveredOrder({ restaurant, customer, subtotal: 12345 });

    const res = await api('get', '/reports/sales?groupBy=restaurant&format=csv').expect(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    const lines = res.text.split('\n');
    expect(lines[0]).toBe('restaurant,restaurantId,orders,subtotal,discount,deliveryFee,taxes,total');
    expect(res.text).toContain('"Dosa, ""King"""');
  });

  test('sales by day, cancellations and riders reports return data and CSV', async () => {
    const restaurant = await seedRestaurant();
    const customer = await makeCustomer();
    const sam = await rider({ cashInHand: 700 });
    const order = await deliveredOrder({ restaurant, customer, riderUser: sam.user._id, subtotal: 8000 });
    await Delivery.create({
      order: order._id,
      rider: sam.user._id,
      status: 'delivered',
      deliveredAt: new Date(),
      earning: 2400,
      distanceKm: 2,
    });
    await Order.create({
      ...(await Order.findById(order._id)).toObject(),
      _id: new mongoose.Types.ObjectId(),
      orderNo: 'CANCELLED-1',
      status: 'CANCELLED',
      cancelledBy: 'customer',
      cancelReason: 'Changed my mind',
      payoutId: null,
      createdAt: new Date(),
    });

    const byDay = await api('get', '/reports/sales').expect(200);
    expect(byDay.body.data).toHaveLength(1);
    expect(byDay.body.data[0]).toMatchObject({ orders: 1, subtotal: 8000 });

    const cancellations = await api('get', '/reports/cancellations').expect(200);
    expect(cancellations.body.data.total).toBe(1);
    expect(cancellations.body.data.byReason[0]).toMatchObject({ reason: 'Changed my mind', count: 1 });
    expect(cancellations.body.data.byWho[0]).toMatchObject({ by: 'customer', count: 1 });
    const cancCsv = await api('get', '/reports/cancellations?format=csv').expect(200);
    expect(cancCsv.text).toContain('reason,Changed my mind,1');

    const riders = await api('get', '/reports/riders').expect(200);
    expect(riders.body.data[0]).toMatchObject({ deliveries: 1, earnings: 2400, cashInHand: 700 });
    const ridersCsv = await api('get', '/reports/riders?format=csv').expect(200);
    expect(ridersCsv.text).toContain('riderId,rider,phone,kycStatus,deliveries,earnings,cashInHand');
  });
});

describe('access control', () => {
  test('non-admins are rejected from every new admin route', async () => {
    const customer = await makeUser('customer');
    const riderUser = await rider();
    const routes = [
      ['get', '/coupons'],
      ['post', '/coupons'],
      ['get', '/banners'],
      ['post', '/banners'],
      ['post', `/riders/${riderUser.profile.id}/cash-deposit`],
      ['get', `/riders/${riderUser.profile.id}/cash-ledger`],
      ['post', '/payouts/generate'],
      ['get', '/payouts'],
      ['get', '/reports/sales'],
      ['get', '/reports/cancellations'],
      ['get', '/reports/riders'],
    ];
    for (const [method, path] of routes) {
      await api(method, path, customer).expect(403);
    }
  });
});
