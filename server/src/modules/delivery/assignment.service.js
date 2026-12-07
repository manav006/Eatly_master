import mongoose from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import {
  DELIVERY_STATUS,
  OFFER_RESPONSE,
  ORDER_STATUS,
  RIDER_KYC_STATUS,
} from '../../config/constants.js';
import { haversineKm, round1 } from '../../utils/geo.js';
import { transaction, afterCommit } from '../../utils/transaction.js';
import { getSettings } from '../settings/service.js';
import { Order } from '../orders/model.js';
import { RiderProfile, Delivery } from './model.js';
import { createNotification, notifyAdmins } from '../notifications/service.js';
import {
  emitRiderOffer,
  emitRiderAssigned,
  emitRiderDeliveryAssigned,
  emitAdminRiderAlert,
} from '../../realtime/socket.js';

const FRESH_LOCATION_MS = 2 * 60 * 1000;
const ACTIVE_DELIVERY_STATUSES = [
  DELIVERY_STATUS.ASSIGNED,
  DELIVERY_STATUS.REACHED_RESTAURANT,
  DELIVERY_STATUS.PICKED_UP,
];
const RIDER_SETTING_KEYS = [
  'riderSearchRadiusKm',
  'riderOfferTimeoutSec',
  'riderAlertMin',
  'riderBasePay',
  'riderPerKm',
];

async function loadRiderSettings() {
  return getSettings(RIDER_SETTING_KEYS);
}

export function computeRiderEarning(distanceKm, settings) {
  const base = Number(settings.riderBasePay) || 0;
  const perKm = Number(settings.riderPerKm) || 0;
  return Math.round(base + perKm * (Number(distanceKm) || 0));
}

// One delivery record per order. Distance is restaurant -> customer.
export async function ensureDeliveryForOrder(order) {
  const distanceKm = round1(
    haversineKm(order.restaurant.location.coordinates, order.addressSnapshot.location.coordinates)
  );
  return Delivery.findOneAndUpdate(
    { order: order._id },
    {
      $setOnInsert: {
        order: order._id,
        status: DELIVERY_STATUS.SEARCHING,
        searchStartedAt: new Date(),
        distanceKm,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

export function assignNearestRider(deliveryId, now = new Date(), preferredUserId = null, skip = []) {
  return transaction(() => offerAvailableRider(deliveryId, now, preferredUserId, skip));
}

async function offerAvailableRider(deliveryId, now, preferredUserId, skip) {
  const delivery = await Delivery.findById(deliveryId);
  if (!delivery) return null;
  if (delivery.rider || [DELIVERY_STATUS.DELIVERED, DELIVERY_STATUS.CANCELLED].includes(delivery.status)) {
    return null;
  }

  const order = await Order.findById(delivery.order).populate(
    'restaurant',
    'name location address phone'
  );
  if (!order) return null;

  if ([ORDER_STATUS.CANCELLED, ORDER_STATUS.REJECTED, ORDER_STATUS.DELIVERED].includes(order.status)) {
    await cancelDeliveryForOrder(order._id, now);
    return null;
  }

  // Expire stale pending offers for this delivery first.
  await Delivery.updateOne(
    { _id: deliveryId },
    { $set: { 'offers.$[offer].response': OFFER_RESPONSE.EXPIRED } },
    { arrayFilters: [{ 'offer.response': OFFER_RESPONSE.PENDING, 'offer.expiresAt': { $lte: now } }] }
  );

  const current = await Delivery.findById(deliveryId);
  const waiting = (current.offers || []).find(
    (offer) => offer.response === OFFER_RESPONSE.PENDING && offer.expiresAt > now
  );
  if (waiting) return waiting;

  const settings = await loadRiderSettings();
  const radiusKm = settings.riderSearchRadiusKm || 5;

  const offeredRiderIds = new Set(skip.map(String));
  for (const offer of current.offers) {
    if (!current.reassignedAt || offer.offeredAt >= current.reassignedAt) offeredRiderIds.add(String(offer.rider));
  }
  const busyRiderIds = new Set();

  const assigned = await Delivery.find({
    rider: { $ne: null },
    status: { $in: ACTIVE_DELIVERY_STATUSES },
  })
    .select('rider')
    .lean();
  for (const item of assigned) busyRiderIds.add(String(item.rider));

  const withPendingOffer = await Delivery.find({
    offers: { $elemMatch: { response: OFFER_RESPONSE.PENDING, expiresAt: { $gt: now } } },
  })
    .select('offers')
    .lean();
  for (const item of withPendingOffer) {
    for (const offer of item.offers) {
      if (offer.response === OFFER_RESPONSE.PENDING && offer.expiresAt > now) {
        busyRiderIds.add(String(offer.rider));
      }
    }
  }

  const excluded = [...new Set([...offeredRiderIds, ...busyRiderIds])].map(
    (id) => new mongoose.Types.ObjectId(id)
  );

  const match = {
    kycStatus: RIDER_KYC_STATUS.APPROVED,
    isOnline: true,
    lastSeenAt: { $gte: new Date(now.getTime() - FRESH_LOCATION_MS) },
  };
  if (excluded.length) match.user = { $nin: excluded };

  const candidates = preferredUserId ? await RiderProfile.find({ user: preferredUserId, isOnline: true, kycStatus: RIDER_KYC_STATUS.APPROVED }).lean() : await RiderProfile.aggregate([
    {
      $geoNear: {
        near: { type: 'Point', coordinates: order.restaurant.location.coordinates },
        distanceField: 'distanceMeters',
        maxDistance: radiusKm * 1000,
        spherical: true,
        query: match,
      },
    },
    { $limit: 5 },
  ]);

  if (preferredUserId && (!candidates.length || busyRiderIds.has(String(preferredUserId)))) {
    throw new ApiError(409, 'RIDER_UNAVAILABLE', 'Choose an available, approved online rider.');
  }
  if (!candidates.length) {
    // Alert the admin once if the search has been running too long.
    const searchStart = current.searchStartedAt || current.createdAt || now;
    const alertAfterMs = (settings.riderAlertMin || 5) * 60 * 1000;
    if (now.getTime() - new Date(searchStart).getTime() >= alertAfterMs) {
      const marked = await Delivery.findOneAndUpdate(
        { _id: deliveryId, assignedAt: null, alertedAt: null },
        { $set: { alertedAt: now } },
        { new: true }
      );
      if (marked) {
        afterCommit(() => emitAdminRiderAlert({
          orderId: String(order._id),
          deliveryId: String(deliveryId),
          at: now,
        }));
        await notifyAdmins({
          type: 'rider_alert',
          title: 'Order waiting for a rider',
          body: `Order ${order.orderNo} has had no rider for ${settings.riderAlertMin || 5} minutes.`,
          data: { orderId: order._id, restaurantId: order.restaurant._id },
        });
      }
    }
    return null;
  }

  const candidate = candidates[0];
  // Competing searches for different orders must serialize on the same rider.
  // A write conflict retries the transaction with fresh busy/offer information.
  await RiderProfile.updateOne({ _id: candidate._id }, { $inc: { __v: 1 } });
  const expiresAt = new Date(now.getTime() + (settings.riderOfferTimeoutSec || 30) * 1000);
  const earning = computeRiderEarning(current.distanceKm, settings);

  const updated = await Delivery.findOneAndUpdate(
    {
      _id: deliveryId,
      status: DELIVERY_STATUS.SEARCHING,
      rider: null,
      offers: { $not: { $elemMatch: { response: OFFER_RESPONSE.PENDING, expiresAt: { $gt: now } } } },
    },
    {
      $push: {
        offers: {
          rider: candidate.user,
          offeredAt: now,
          expiresAt,
          response: OFFER_RESPONSE.PENDING,
        },
      },
      $set: { earning },
    },
    { new: true }
  );

  if (!updated) return null;

  afterCommit(() => emitRiderOffer(candidate.user, {
    deliveryId: String(deliveryId),
    orderId: String(order._id),
    restaurantName: order.restaurant.name,
    pickupAddress: [order.restaurant.address?.line1, order.restaurant.address?.city]
      .filter(Boolean)
      .join(', '),
    dropAddress: [order.addressSnapshot.line1, order.addressSnapshot.city]
      .filter(Boolean)
      .join(', '),
    distanceKm: current.distanceKm,
    earning,
    expiresAt,
  }));

  return updated.offers[updated.offers.length - 1];
}

export async function startAssignmentForOrder(orderId, now = new Date()) {
  const order = await Order.findById(orderId).populate('restaurant', 'name location address phone');
  if (!order || !order.restaurant) return null;
  if ([ORDER_STATUS.CANCELLED, ORDER_STATUS.REJECTED, ORDER_STATUS.DELIVERED].includes(order.status)) {
    return null;
  }
  const delivery = await ensureDeliveryForOrder(order);
  return assignNearestRider(delivery._id, now);
}

export function acceptOffer(riderUser, deliveryId, now = new Date()) {
  return transaction(() => acceptAvailableOffer(riderUser, deliveryId, now));
}

async function acceptAvailableOffer(riderUser, deliveryId, now) {
  const delivery = await Delivery.findOneAndUpdate(
    {
      _id: deliveryId,
      rider: null,
      status: DELIVERY_STATUS.SEARCHING,
      offers: {
        $elemMatch: {
          rider: riderUser._id,
          response: OFFER_RESPONSE.PENDING,
          expiresAt: { $gt: now },
        },
      },
    },
    {
      $set: {
        rider: riderUser._id,
        status: DELIVERY_STATUS.ASSIGNED,
        assignedAt: now,
        'offers.$[offer].response': OFFER_RESPONSE.ACCEPTED,
      },
    },
    {
      new: true,
      arrayFilters: [
        { 'offer.rider': riderUser._id, 'offer.response': OFFER_RESPONSE.PENDING },
      ],
    }
  ).populate({ path: 'order', populate: { path: 'restaurant', select: 'name location' } });

  if (!delivery || !delivery.order) {
    throw new ApiError(
      409,
      'OFFER_NOT_AVAILABLE',
      'This delivery offer is no longer available. It may have expired or been taken.'
    );
  }

  await Delivery.updateOne(
    { _id: deliveryId, 'offers.response': OFFER_RESPONSE.PENDING },
    { $set: { 'offers.$[offer].response': OFFER_RESPONSE.EXPIRED } },
    { arrayFilters: [{ 'offer.response': OFFER_RESPONSE.PENDING }] }
  );

  const order = delivery.order;
  order.rider = riderUser._id;
  await order.save();

  const profile = await RiderProfile.findOne({ user: riderUser._id }).lean();
  afterCommit(() => emitRiderAssigned(order, riderUser, profile));
  afterCommit(() => emitRiderDeliveryAssigned(riderUser._id, {
    deliveryId: String(deliveryId),
    orderId: String(order._id),
  }));

  await createNotification(order.customer, {
    type: 'rider_assigned',
    title: 'Delivery partner assigned',
    body: `${riderUser.name || 'Your delivery partner'} will deliver your order.`,
    data: { orderId: order._id, restaurantId: order.restaurant._id },
  });
  await createNotification(riderUser._id, {
    type: 'delivery_assigned',
    title: 'New delivery assigned',
    body: `Pick up order ${order.orderNo} from ${order.restaurant.name}.`,
    data: { orderId: order._id, restaurantId: order.restaurant._id },
  });

  return delivery;
}

export async function declineOffer(riderUser, deliveryId, now = new Date()) {
  const result = await Delivery.updateOne(
    {
      _id: deliveryId,
      offers: { $elemMatch: { rider: riderUser._id, response: OFFER_RESPONSE.PENDING } },
    },
    { $set: { 'offers.$[offer].response': OFFER_RESPONSE.DECLINED } },
    {
      arrayFilters: [{ 'offer.rider': riderUser._id, 'offer.response': OFFER_RESPONSE.PENDING }],
    }
  );

  if (!result.matchedCount) {
    throw new ApiError(409, 'OFFER_NOT_AVAILABLE', 'This delivery offer is no longer available.');
  }

  return assignNearestRider(deliveryId, now);
}

// Expire old offers and retry assignment. Safe to run twice.
export async function expireOffersAndReassign(now = new Date()) {
  const withExpiredOffer = await Delivery.find({
    rider: null,
    status: DELIVERY_STATUS.SEARCHING,
    offers: {
      $elemMatch: { response: OFFER_RESPONSE.PENDING, expiresAt: { $lte: now } },
    },
  })
    .select('_id')
    .lean();

  for (const item of withExpiredOffer) {
    await Delivery.updateOne(
      { _id: item._id },
      { $set: { 'offers.$[offer].response': OFFER_RESPONSE.EXPIRED } },
      {
        arrayFilters: [
          { 'offer.response': OFFER_RESPONSE.PENDING, 'offer.expiresAt': { $lte: now } },
        ],
      }
    );
  }

  const searching = await Delivery.find({
    rider: null,
    status: DELIVERY_STATUS.SEARCHING,
  })
    .select('_id')
    .lean();

  for (const item of searching) {
    await assignNearestRider(item._id, now);
  }

  return withExpiredOffer.length;
}

// Free the rider and close open offers when the order is cancelled or rejected.
export async function cancelDeliveryForOrder(orderId, now = new Date()) {
  return Delivery.updateOne(
    { order: orderId, status: { $nin: [DELIVERY_STATUS.DELIVERED, DELIVERY_STATUS.CANCELLED] } },
    {
      $set: {
        status: DELIVERY_STATUS.CANCELLED,
        rider: null,
        cancelledAt: now,
        'offers.$[offer].response': OFFER_RESPONSE.EXPIRED,
      },
    },
    { arrayFilters: [{ 'offer.response': OFFER_RESPONSE.PENDING }] }
  );
}

export async function getActiveDeliveryForRider(riderUserId) {
  return Delivery.findOne({
    rider: riderUserId,
    status: { $in: ACTIVE_DELIVERY_STATUSES },
  });
}
