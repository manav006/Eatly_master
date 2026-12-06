import { ApiError } from '../../utils/ApiError.js';
import { Order } from '../orders/model.js';
import { Delivery, RiderProfile } from '../delivery/model.js';
import { Restaurant } from '../restaurants/model.js';
import { User } from '../users/model.js';
import { Payout } from '../payouts/model.js';
import { dateFilter } from './filters.js';

export function serializePayout(payout, partyName = '') {
  return {
    id: payout._id,
    partyType: payout.partyType,
    party: String(payout.party),
    partyName,
    periodStart: payout.periodStart,
    periodEnd: payout.periodEnd,
    gross: payout.gross,
    commission: payout.commission,
    taxes: payout.taxes,
    net: payout.net,
    status: payout.status,
    reference: payout.reference,
    note: payout.note,
    ordersCount: payout.ordersCount,
    paidAt: payout.paidAt,
    createdAt: payout.createdAt,
  };
}

// Load display names for a mixed list of restaurant and rider payouts.
async function partyNames(payouts) {
  const restaurantIds = payouts.filter((p) => p.partyType === 'restaurant').map((p) => p.party);
  const riderIds = payouts.filter((p) => p.partyType === 'rider').map((p) => p.party);

  const [restaurants, riders] = await Promise.all([
    restaurantIds.length ? Restaurant.find({ _id: { $in: restaurantIds } }).select('name').lean() : [],
    riderIds.length ? User.find({ _id: { $in: riderIds } }).select('name phone').lean() : [],
  ]);

  const names = new Map();
  for (const restaurant of restaurants) names.set(String(restaurant._id), restaurant.name);
  for (const rider of riders) names.set(String(rider._id), `${rider.name || 'Rider'} (${rider.phone || ''})`);
  return names;
}

async function restaurantPayouts({ periodStart, periodEnd }, adminId) {
  const orders = await Order.find({
    status: 'DELIVERED',
    payoutId: null,
    deliveredAt: { $gte: periodStart, $lte: periodEnd },
  })
    .populate('restaurant', 'name commissionPct')
    .lean();

  const groups = new Map();
  for (const order of orders) {
    if (!order.restaurant) continue;
    const key = String(order.restaurant._id);
    const group = groups.get(key) || {
      restaurantId: order.restaurant._id,
      commissionPct: order.restaurant.commissionPct || 0,
      orders: [],
    };
    group.orders.push(order);
    groups.set(key, group);
  }

  const created = [];
  for (const group of groups.values()) {
    const ids = group.orders.map((order) => order._id);
    // Coupon discounts are treated as restaurant-funded (the simplest option).
    const gross = group.orders.reduce(
      (sum, order) => sum + Math.max(0, order.pricing.subtotal - order.pricing.discount),
      0
    );
    const commission = Math.round((gross * group.commissionPct) / 100);
    const net = gross - commission;

    const payout = await Payout.create({
      partyType: 'restaurant',
      party: group.restaurantId,
      periodStart,
      periodEnd,
      gross,
      commission,
      taxes: 0,
      net,
      ordersCount: ids.length,
      createdBy: adminId,
    });

    const result = await Order.updateMany(
      { _id: { $in: ids }, payoutId: null },
      { $set: { payoutId: payout._id } }
    );
    if (result.modifiedCount !== ids.length) {
      throw new ApiError(409, 'PAYOUT_CONFLICT', 'Another payout run took these orders. Please try again.');
    }
    created.push(payout);
  }
  return created;
}

async function riderPayouts({ periodStart, periodEnd }, adminId) {
  const deliveries = await Delivery.find({
    status: 'delivered',
    payoutId: null,
    deliveredAt: { $gte: periodStart, $lte: periodEnd },
  }).lean();

  const groups = new Map();
  for (const delivery of deliveries) {
    if (!delivery.rider) continue;
    const key = String(delivery.rider);
    const group = groups.get(key) || { riderId: delivery.rider, deliveries: [] };
    group.deliveries.push(delivery);
    groups.set(key, group);
  }

  const created = [];
  for (const group of groups.values()) {
    const ids = group.deliveries.map((delivery) => delivery._id);
    const total = group.deliveries.reduce((sum, delivery) => sum + (delivery.earning || 0), 0);

    const payout = await Payout.create({
      partyType: 'rider',
      party: group.riderId,
      periodStart,
      periodEnd,
      gross: total,
      commission: 0,
      taxes: 0,
      net: total,
      ordersCount: ids.length,
      createdBy: adminId,
    });

    const result = await Delivery.updateMany(
      { _id: { $in: ids }, payoutId: null },
      { $set: { payoutId: payout._id } }
    );
    if (result.modifiedCount !== ids.length) {
      throw new ApiError(409, 'PAYOUT_CONFLICT', 'Another payout run took these deliveries. Please try again.');
    }
    created.push(payout);
  }
  return created;
}

// One payout per restaurant or rider. Running it again for the same period
// finds nothing new, so it never pays the same order twice.
export async function generatePayouts(payload, adminId) {
  const created =
    payload.partyType === 'restaurant'
      ? await restaurantPayouts(payload, adminId)
      : await riderPayouts(payload, adminId);

  const names = await partyNames(created);
  return {
    data: created.map((payout) => serializePayout(payout, names.get(String(payout.party)) || '')),
    details: {
      partyType: payload.partyType,
      periodStart: payload.periodStart,
      periodEnd: payload.periodEnd,
      payoutIds: created.map((payout) => String(payout._id)),
      totalNet: created.reduce((sum, payout) => sum + payout.net, 0),
    },
  };
}

export async function listPayouts(query) {
  const { page, limit, partyType, status, party, from, to } = query;
  const filter = { ...dateFilter({ from, to }, 'periodStart') };
  if (partyType) filter.partyType = partyType;
  if (status) filter.status = status;
  if (party) filter.party = party;

  const [items, total] = await Promise.all([
    Payout.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Payout.countDocuments(filter),
  ]);

  const names = await partyNames(items);
  const data = items.map((item) => serializePayout(item, names.get(String(item.party)) || ''));
  const csv = data.map((item) => ({
    id: String(item.id),
    partyType: item.partyType,
    partyName: item.partyName,
    periodStart: item.periodStart,
    periodEnd: item.periodEnd,
    gross: item.gross,
    commission: item.commission,
    net: item.net,
    status: item.status,
    reference: item.reference,
    ordersCount: item.ordersCount,
  }));

  return { data, meta: { page, limit, total, pages: Math.ceil(total / limit) || 1 }, csv };
}

export async function getPayout(id) {
  const payout = await Payout.findById(id);
  if (!payout) throw new ApiError(404, 'PAYOUT_NOT_FOUND', 'That payout does not exist.');

  const names = await partyNames([payout]);
  let orders = [];
  if (payout.partyType === 'restaurant') {
    orders = await Order.find({ payoutId: payout._id })
      .select('orderNo status pricing deliveredAt cashToCollect')
      .sort({ deliveredAt: 1 })
      .lean();
  } else {
    const deliveries = await Delivery.find({ payoutId: payout._id })
      .select('order earning distanceKm deliveredAt')
      .populate('order', 'orderNo status pricing deliveredAt cashToCollect')
      .sort({ deliveredAt: 1 })
      .lean();
    orders = deliveries.map((delivery) => ({
      ...(delivery.order || {}),
      earning: delivery.earning,
      distanceKm: delivery.distanceKm,
    }));
  }

  return {
    data: {
      payout: serializePayout(payout, names.get(String(payout.party)) || ''),
      orders: orders.map((order) => ({
        id: order._id,
        orderNo: order.orderNo,
        status: order.status,
        total: order.pricing?.total ?? 0,
        cashToCollect: order.cashToCollect ?? 0,
        deliveredAt: order.deliveredAt ?? null,
        ...(order.earning !== undefined && { earning: order.earning, distanceKm: order.distanceKm }),
      })),
    },
  };
}

export async function markPayoutPaid(id, payload) {
  const payout = await Payout.findById(id);
  if (!payout) throw new ApiError(404, 'PAYOUT_NOT_FOUND', 'That payout does not exist.');
  if (payout.status === 'paid') {
    throw new ApiError(409, 'PAYOUT_ALREADY_PAID', 'This payout is already marked as paid.');
  }

  payout.status = 'paid';
  payout.paidAt = new Date();
  if (payload.reference) payout.reference = payload.reference;
  if (payload.note) payout.note = payload.note;
  await payout.save();

  const names = await partyNames([payout]);
  return {
    data: serializePayout(payout, names.get(String(payout.party)) || ''),
    details: { reference: payout.reference, note: payout.note },
  };
}

export async function riderCashForProfile(riderProfileId) {
  const rider = await RiderProfile.findById(riderProfileId).select('cashInHand');
  if (!rider) throw new ApiError(404, 'RIDER_NOT_FOUND', 'That delivery partner does not exist.');
  return rider.cashInHand;
}
