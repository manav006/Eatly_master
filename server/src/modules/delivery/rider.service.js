import { transaction, afterCommit } from '../../utils/transaction.js';
import { ApiError } from '../../utils/ApiError.js';
import {
  DELIVERY_STATUS,
  OFFER_RESPONSE,
  ORDER_STATUS,
  RIDER_KYC_STATUS,
  ROLES,
} from '../../config/constants.js';
import { encryptValue, maskAccountNumber } from '../../utils/encryption.js';
import { documentSignedUrl } from '../uploads/cloudinary.service.js';
import { applyStatus } from '../orders/stateMachine.js';
import { emitOrderStatus } from '../../realtime/socket.js';
import { getSetting } from '../settings/service.js';
import { RiderProfile, Delivery } from './model.js';
import { acceptOffer, declineOffer, computeRiderEarning } from './assignment.service.js';
import { createNotification, notifyAdmins } from '../notifications/service.js';

const ACTIVE_DELIVERY_STATUSES = [
  DELIVERY_STATUS.ASSIGNED,
  DELIVERY_STATUS.REACHED_RESTAURANT,
  DELIVERY_STATUS.PICKED_UP,
];

export function serializeRiderProfile(profile, user, { forAdmin = false } = {}) {
  const plain = profile.toObject ? profile.toObject() : profile;
  const populatedUser = plain.user && typeof plain.user === 'object' && plain.user.phone ? plain.user : null;
  const baseUser = populatedUser || user;

  const documents = (plain.kycDocs || []).map((doc) => ({
    type: doc.type,
    number: doc.number,
    verified: doc.verified,
    hasFile: Boolean(doc.publicId),
    ...(forAdmin ? { url: documentSignedUrl(doc.publicId, doc.format) } : {}),
  }));

  const bank = plain.bank || {};

  return {
    id: plain._id,
    user: baseUser
      ? { id: baseUser._id, name: baseUser.name || '', phone: baseUser.phone || '', email: baseUser.email || '' }
      : plain.user,
    vehicleType: plain.vehicleType,
    vehicleNo: plain.vehicleNo,
    licenseNo: plain.licenseNo,
    kycStatus: plain.kycStatus,
    rejectReason: plain.rejectReason || '',
    kycDocs: documents,
    isOnline: plain.isOnline,
    location: plain.location,
    lastSeenAt: plain.lastSeenAt,
    ratingAvg: plain.ratingAvg || 0,
    ratingCount: plain.ratingCount || 0,
    cashInHand: plain.cashInHand,
    bank: {
      holderName: bank.holderName || '',
      ifsc: bank.ifsc || '',
      upiId: bank.upiId || '',
      accountNoMasked: maskAccountNumber(bank.accountNoEncrypted),
      hasAccount: Boolean(bank.accountNoEncrypted),
    },
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
}

function orderView(order) {
  const restaurant = order.restaurant || {};
  const customer = order.customer || {};
  return {
    id: order._id,
    orderNo: order.orderNo,
    status: order.status,
    items: order.items,
    pricing: order.pricing,
    cashToCollect: order.cashToCollect,
    instructions: order.instructions || '',
    restaurant: {
      id: restaurant._id,
      name: restaurant.name || '',
      phone: restaurant.phone || '',
      address: restaurant.address || null,
      location: restaurant.location || null,
    },
    customer: {
      name: customer.name || '',
      phone: customer.phone || '',
    },
    address: order.addressSnapshot,
    placedAt: order.placedAt,
    acceptedAt: order.acceptedAt,
    readyAt: order.readyAt,
  };
}

export function serializeRiderDelivery(delivery) {
  const plain = delivery.toObject ? delivery.toObject() : delivery;
  return {
    id: plain._id,
    status: plain.status,
    distanceKm: plain.distanceKm,
    earning: plain.earning,
    assignedAt: plain.assignedAt,
    reachedRestaurantAt: plain.reachedRestaurantAt,
    pickedUpAt: plain.pickedUpAt,
    deliveredAt: plain.deliveredAt,
    order: plain.order && plain.order.orderNo ? orderView(plain.order) : String(plain.order),
  };
}

async function getProfileOrThrow(user) {
  const profile = await RiderProfile.findOne({ user: user._id });
  if (!profile) {
    throw new ApiError(
      404,
      'RIDER_PROFILE_NOT_FOUND',
      'You have not registered as a delivery partner yet.'
    );
  }
  return profile;
}

function bankFields(bank) {
  if (!bank) return undefined;
  return {
    holderName: bank.holderName,
    accountNoEncrypted: encryptValue(bank.accountNo),
    ifsc: bank.ifsc,
    upiId: bank.upiId || '',
  };
}

export async function registerRider(user, payload) {
  if ([ROLES.ADMIN, ROLES.RESTAURANT_OWNER, ROLES.RESTAURANT_STAFF].includes(user.role)) {
    throw new ApiError(403, 'FORBIDDEN', 'This account cannot register as a delivery partner.');
  }

  const existing = await RiderProfile.findOne({ user: user._id });
  if (existing) {
    throw new ApiError(409, 'RIDER_EXISTS', 'You already have a delivery partner profile.');
  }

  const profile = await RiderProfile.create({
    user: user._id,
    vehicleType: payload.vehicleType,
    vehicleNo: payload.vehicleNo,
    licenseNo: payload.licenseNo,
    kycStatus: RIDER_KYC_STATUS.PENDING,
    bank: bankFields(payload.bank) || {},
  });

  if (user.role !== ROLES.RIDER) {
    user.role = ROLES.RIDER;
    await user.save();
  }

  await notifyAdmins({
    type: 'approval_pending',
    title: 'New delivery partner waiting for approval',
    body: `${user.name || user.email || user.phone || 'A user'} submitted delivery partner KYC.`,
  });

  return profile;
}

export async function submitKyc(user, { documents, bank }) {
  const profile = await getProfileOrThrow(user);

  for (const incoming of documents) {
    const existing = profile.kycDocs.find((doc) => doc.type === incoming.type);
    const values = {
      number: incoming.number || existing?.number || '',
      publicId: incoming.publicId || existing?.publicId || '',
      format: incoming.format || existing?.format || '',
    };
    if (existing) Object.assign(existing, values);
    else profile.kycDocs.push({ type: incoming.type, ...values });
  }

  if (bank) profile.bank = bankFields(bank);

  if (profile.kycStatus === RIDER_KYC_STATUS.REJECTED) {
    profile.kycStatus = RIDER_KYC_STATUS.PENDING;
    profile.rejectReason = '';
  }

  await profile.save();
  return profile;
}

export async function getRiderMe(user) {
  const profile = await getProfileOrThrow(user);
  return serializeRiderProfile(profile, user);
}

export async function setOnlineStatus(user, isOnline) {
  const profile = await getProfileOrThrow(user);

  if (isOnline && profile.kycStatus !== RIDER_KYC_STATUS.APPROVED) {
    throw new ApiError(
      403,
      'RIDER_NOT_APPROVED',
      'Your delivery partner account must be approved before you can go online.'
    );
  }

  // Going online is a fresh presence signal: keep the last known position
  // usable for the next 2 minutes even if the browser has no GPS yet. The
  // app's location watch keeps it fresh after that.
  if (isOnline && (profile.location?.coordinates || []).some((value) => Number(value) !== 0)) {
    profile.lastSeenAt = new Date();
  }

  profile.isOnline = isOnline;
  await profile.save();
  return profile;
}

export async function updateRiderLocation(user, { lat, lng }) {
  const profile = await getProfileOrThrow(user);
  profile.location = { type: 'Point', coordinates: [lng, lat] };
  profile.lastSeenAt = new Date();
  await profile.save();
  return profile;
}

export async function getCurrentOffer(user, now = new Date()) {
  const delivery = await Delivery.findOne({
    rider: null,
    offers: {
      $elemMatch: {
        rider: user._id,
        response: OFFER_RESPONSE.PENDING,
        expiresAt: { $gt: now },
      },
    },
  }).populate({ path: 'order', populate: { path: 'restaurant', select: 'name address location' } });

  if (!delivery || !delivery.order) return null;

  const offer = delivery.offers.find(
    (item) =>
      String(item.rider) === String(user._id) &&
      item.response === OFFER_RESPONSE.PENDING &&
      item.expiresAt > now
  );
  if (!offer) return null;

  return {
    deliveryId: delivery._id,
    expiresAt: offer.expiresAt,
    distanceKm: delivery.distanceKm,
    earning: delivery.earning,
    order: {
      id: delivery.order._id,
      orderNo: delivery.order.orderNo,
      cashToCollect: delivery.order.cashToCollect,
      restaurant: {
        name: delivery.order.restaurant?.name || '',
        address: delivery.order.restaurant?.address || null,
      },
      dropAddress: delivery.order.addressSnapshot,
    },
  };
}

export async function acceptRiderOffer(user, deliveryId) {
  await acceptOffer(user, deliveryId);
  return getActiveDelivery(user);
}

export async function declineRiderOffer(user, deliveryId) {
  await declineOffer(user, deliveryId);
  return { declined: true };
}

export async function getActiveDelivery(user) {
  const delivery = await Delivery.findOne({
    rider: user._id,
    status: { $in: ACTIVE_DELIVERY_STATUSES },
  }).populate([
    { path: 'order', populate: { path: 'restaurant', select: 'name phone address location' } },
    { path: 'order', populate: { path: 'customer', select: 'name phone' } },
  ]);

  if (!delivery) return null;
  return serializeRiderDelivery(delivery);
}

export async function listRiderDeliveries(user, query) {
  const filter = { rider: user._id };
  if (query.status) filter.status = query.status;

  const [items, total] = await Promise.all([
    Delivery.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate({ path: 'order', select: 'orderNo status cashToCollect pricing' }),
    Delivery.countDocuments(filter),
  ]);

  return {
    items: items.map((delivery) => serializeRiderDelivery(delivery)),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

async function getOwnDeliveryOrThrow(user, deliveryId, statuses) {
  const delivery = await Delivery.findOne({
    _id: deliveryId,
    rider: user._id,
    ...(statuses ? { status: { $in: statuses } } : {}),
  }).populate([
    { path: 'order', populate: { path: 'restaurant', select: 'name phone address location' } },
    { path: 'order', populate: { path: 'customer', select: 'name phone' } },
  ]);

  if (!delivery) {
    throw new ApiError(404, 'DELIVERY_NOT_FOUND', 'That delivery is not assigned to you.');
  }
  return delivery;
}

export function markReachedRestaurant(user, deliveryId) {
  return transaction(() => markReachedRestaurantInSession(user, deliveryId));
}

async function markReachedRestaurantInSession(user, deliveryId) {
  const delivery = await getOwnDeliveryOrThrow(user, deliveryId, [DELIVERY_STATUS.ASSIGNED]);
  delivery.status = DELIVERY_STATUS.REACHED_RESTAURANT;
  delivery.reachedRestaurantAt = new Date();
  await delivery.save();
  return serializeRiderDelivery(delivery);
}

export function markPickedUp(user, deliveryId) {
  return transaction(() => markPickedUpInSession(user, deliveryId));
}

async function markPickedUpInSession(user, deliveryId) {
  const delivery = await getOwnDeliveryOrThrow(user, deliveryId, [
    DELIVERY_STATUS.ASSIGNED,
    DELIVERY_STATUS.REACHED_RESTAURANT,
  ]);
  const order = delivery.order;

  if (order.status !== ORDER_STATUS.READY) {
    throw new ApiError(
      409,
      'ORDER_NOT_READY',
      'The restaurant has not marked this food ready yet. Please wait.'
    );
  }

  applyStatus(order, ORDER_STATUS.PICKED_UP, { by: 'rider', note: 'Picked up from restaurant' });
  await order.save();

  delivery.status = DELIVERY_STATUS.PICKED_UP;
  delivery.pickedUpAt = new Date();
  await delivery.save();

  afterCommit(() => emitOrderStatus(order, ORDER_STATUS.PICKED_UP));

  await createNotification(order.customer?._id || order.customer, {
    type: 'order_picked_up',
    title: 'Order picked up',
    body: 'Your delivery partner picked up your order and is on the way.',
    data: { orderId: order._id, restaurantId: order.restaurant?._id },
  });

  return serializeRiderDelivery(delivery);
}

export function markDelivered(user, deliveryId, { otp }) {
  return transaction(() => markDeliveredInSession(user, deliveryId, { otp }));
}

async function markDeliveredInSession(user, deliveryId, { otp }) {
  const delivery = await getOwnDeliveryOrThrow(user, deliveryId, [DELIVERY_STATUS.PICKED_UP]);
  const order = delivery.order;

  if (order.status !== ORDER_STATUS.PICKED_UP) {
    throw new ApiError(409, 'INVALID_STATUS_TRANSITION', 'This order is not out for delivery.');
  }

  if (!order.deliveryOtp || String(otp) !== String(order.deliveryOtp)) {
    throw new ApiError(
      400,
      'INVALID_DELIVERY_OTP',
      'That OTP is not correct. Ask the customer for the 4-digit code shown in their app.'
    );
  }

  const now = new Date();
  applyStatus(order, ORDER_STATUS.DELIVERED, { by: 'rider', note: 'Delivered - cash collected' });
  await order.save();

  const basePay = Number(await getSetting('riderBasePay')) || 0;
  const perKm = Number(await getSetting('riderPerKm')) || 0;
  const earning = computeRiderEarning(delivery.distanceKm, {
    riderBasePay: basePay,
    riderPerKm: perKm,
  });

  delivery.status = DELIVERY_STATUS.DELIVERED;
  delivery.deliveredAt = now;
  delivery.earning = earning;
  await delivery.save();

  await RiderProfile.updateOne(
    { user: user._id },
    { $inc: { cashInHand: order.cashToCollect } }
  );

  afterCommit(() => emitOrderStatus(order, ORDER_STATUS.DELIVERED));

  await createNotification(order.customer?._id || order.customer, {
    type: 'order_delivered',
    title: 'Order delivered',
    body: 'Enjoy your food! You can rate this order now.',
    data: { orderId: order._id, restaurantId: order.restaurant?._id },
  });

  return serializeRiderDelivery(delivery);
}

export async function getRiderEarnings(user) {
  const profile = await getProfileOrThrow(user);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());

  const delivered = await Delivery.find({
    rider: user._id,
    status: DELIVERY_STATUS.DELIVERED,
  })
    .sort({ deliveredAt: -1 })
    .limit(100)
    .populate({ path: 'order', select: 'orderNo pricing cashToCollect' });

  const sumSince = (from) =>
    delivered
      .filter((delivery) => delivery.deliveredAt && delivery.deliveredAt >= from)
      .reduce((sum, delivery) => sum + (delivery.earning || 0), 0);

  const todayPaise = sumSince(startOfToday);
  const weekPaise = sumSince(startOfWeek);
  const allTimePaise = delivered.reduce((sum, delivery) => sum + (delivery.earning || 0), 0);

  return {
    todayPaise,
    weekPaise,
    allTimePaise,
    cashInHand: profile.cashInHand,
    deliveries: delivered.slice(0, 20).map((delivery) => ({
      id: delivery._id,
      deliveredAt: delivery.deliveredAt,
      earning: delivery.earning,
      distanceKm: delivery.distanceKm,
      orderNo: delivery.order?.orderNo || '',
      orderTotal: delivery.order?.pricing?.total || 0,
    })),
  };
}
