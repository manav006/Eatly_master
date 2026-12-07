import { transaction, afterCommit } from '../../utils/transaction.js';
import crypto from 'node:crypto';
import { Cart } from '../cart/model.js';
import { Restaurant } from '../restaurants/model.js';
import { ApiError } from '../../utils/ApiError.js';
import { haversineKm, round1 } from '../../utils/geo.js';
import { ORDER_STATUS, ROLES } from '../../config/constants.js';
import { getSettings } from '../settings/service.js';
import { isOpenRightNow } from '../restaurants/discovery.service.js';
import { resolveCartItems, requireUsableCart, computeBill } from './pricing.js';
import { validateCouponForCart, serializeCoupon } from '../coupons/service.js';
import { applyStatus } from './stateMachine.js';
import { Order } from './model.js';
import { RiderProfile } from '../delivery/model.js';
import { Review } from '../reviews/model.js';
import { createNotification } from '../notifications/service.js';
import {
  emitNewOrder,
  emitOrderStatus,
  emitOrderCancelled,
} from '../../realtime/socket.js';
import { cancelDeliveryForOrder } from '../delivery/assignment.service.js';

const SETTING_KEYS = [
  'serviceRadiusKm',
  'minOrder',
  'deliveryFeeBase',
  'deliveryFeeBaseKm',
  'deliveryFeePerExtraKm',
  'freeDeliveryAbove',
  'platformFee',
];

async function loadPricingSettings() {
  return getSettings(SETTING_KEYS);
}

function findAddress(user, addressId) {
  if (typeof user.addresses?.id === 'function') {
    return user.addresses.id(addressId) || null;
  }
  return (user.addresses || []).find((address) => String(address._id) === String(addressId)) || null;
}

function toEtaMinutes(avgPrepTimeMin, distanceKm) {
  return Math.round((avgPrepTimeMin || 0) + (distanceKm / 20) * 60);
}

async function prepareContext(user, { addressId, couponCode }) {
  const cart = await Cart.findOne({ user: user._id });
  if (!cart || cart.items.length === 0) {
    throw new ApiError(400, 'CART_EMPTY', 'Your cart is empty.');
  }

  const lines = requireUsableCart(await resolveCartItems(cart));

  const restaurant = await Restaurant.findById(cart.restaurant);
  if (!restaurant) {
    throw new ApiError(404, 'RESTAURANT_NOT_FOUND', 'That restaurant no longer exists.');
  }
  if (restaurant.status !== 'approved' || !isOpenRightNow(restaurant)) {
    throw new ApiError(400, 'RESTAURANT_UNAVAILABLE', `${restaurant.name} is not accepting orders right now.`);
  }

  const address = findAddress(user, addressId);
  if (!address) throw new ApiError(404, 'ADDRESS_NOT_FOUND', 'Delivery address not found.');

  const settings = await loadPricingSettings();
  const distanceKm = round1(
    haversineKm(restaurant.location.coordinates, address.location.coordinates)
  );

  if (distanceKm > settings.serviceRadiusKm) {
    throw new ApiError(
      400,
      'OUT_OF_RADIUS',
      `${restaurant.name} delivers only within ${settings.serviceRadiusKm} km - this address is ${distanceKm} km away.`
    );
  }

  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const minOrder = restaurant.minOrder > 0 ? restaurant.minOrder : settings.minOrder;

  let coupon = null;
  let discount = 0;
  if (couponCode && String(couponCode).trim()) {
    const validated = await validateCouponForCart(user, couponCode, restaurant._id, subtotal);
    coupon = validated.coupon;
    discount = validated.discount;
  }

  const pricing = computeBill({ lines, restaurant, distanceKm, settings, discount });

  return {
    cart,
    restaurant,
    address,
    settings,
    distanceKm,
    lines,
    subtotal,
    minOrder,
    isMinOrderMet: subtotal >= minOrder,
    coupon,
    discount,
    pricing,
    etaMinutes: toEtaMinutes(restaurant.avgPrepTimeMin, distanceKm),
  };
}

export async function quoteOrder(user, payload) {
  const context = await prepareContext(user, payload);

  return {
    restaurant: {
      id: String(context.restaurant._id),
      name: context.restaurant.name,
      isOpen: context.restaurant.isOpen,
      minOrder: context.minOrder,
      packagingFee: context.restaurant.packagingFee,
      avgPrepTimeMin: context.restaurant.avgPrepTimeMin,
    },
    address: {
      id: String(context.address._id),
      label: context.address.label,
      line1: context.address.line1,
      line2: context.address.line2,
      city: context.address.city,
      pincode: context.address.pincode,
    },
    items: context.lines.map((line) => ({
      id: line.cartItemId,
      name: line.name,
      variantName: line.variantName,
      addons: line.addons.map((addon) => ({ name: addon.name, price: addon.price })),
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      lineTotal: line.lineTotal,
    })),
    pricing: context.pricing,
    coupon: context.coupon ? serializeCoupon(context.coupon, context.discount) : null,
    distanceKm: context.distanceKm,
    etaMinutes: context.etaMinutes,
    minOrder: context.minOrder,
    isMinOrderMet: context.isMinOrderMet,
  };
}

function generateOrderNo() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `EATLY-${year}${month}${day}-${suffix}`;
}

export async function createOrder(user, payload) {
  const context = await prepareContext(user, payload);

  if (!context.isMinOrderMet) {
    throw new ApiError(
      400,
      'MIN_ORDER_NOT_MET',
      `Minimum order is Rs ${Math.round(context.minOrder / 100)} - your cart is Rs ${Math.round(context.subtotal / 100)}.`
    );
  }

  const placedAt = new Date();

  const order = await Order.create({
    orderNo: generateOrderNo(),
    customer: user._id,
    restaurant: context.restaurant._id,
    status: ORDER_STATUS.PLACED,
    addressSnapshot: {
      label: context.address.label || '',
      line1: context.address.line1,
      line2: context.address.line2 || '',
      landmark: context.address.landmark || '',
      city: context.address.city || '',
      pincode: context.address.pincode || '',
      location: {
        type: 'Point',
        coordinates: context.address.location.coordinates,
      },
    },
    items: context.lines.map((line) => ({
      menuItem: line.menuItemId,
      name: line.name,
      variantName: line.variantName,
      addons: line.addons.map((addon) => ({ name: addon.name, price: addon.price })),
      unitPrice: line.unitPrice,
      quantity: line.quantity,
      lineTotal: line.lineTotal,
    })),
    pricing: context.pricing,
    cashToCollect: context.pricing.total,
    coupon: context.coupon ? context.coupon._id : null,
    couponCode: context.coupon ? context.coupon.code : null,
    instructions: payload.instructions || '',
    deliveryOtp: String(crypto.randomInt(1000, 10000)),
    placedAt,
    timeline: [
      {
        status: ORDER_STATUS.PLACED,
        by: 'customer',
        note: 'Order placed (Cash on Delivery)',
        at: placedAt,
      },
    ],
  });

  await Cart.deleteOne({ user: user._id });

  emitNewOrder(order);

  await createNotification(context.restaurant.owner, {
    type: 'new_order',
    title: 'New order received',
    body: `Order ${order.orderNo} is waiting for your response.`,
    data: { orderId: order._id, restaurantId: context.restaurant._id },
  });

  return {
    order: serializeOrder(order, { detail: true }),
  };
}

export async function listOrders(user, query) {
  const filter = { customer: user._id };
  if (query.status) filter.status = query.status;

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate('restaurant', 'name logoUrl')
      .lean(),
    Order.countDocuments(filter),
  ]);

  return {
    items: orders.map((order) => serializeOrder(order)),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getOrder(user, orderId) {
  const order = await Order.findOne({ _id: orderId, customer: user._id })
    .populate('restaurant', 'name logoUrl phone location')
    .populate('rider', 'name phone')
    .lean();
  if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');

  const view = serializeOrder(order, { detail: true });
  if (order.rider) {
    const profile = await RiderProfile.findOne({ user: order.rider._id })
      .select('vehicleType vehicleNo')
      .lean();
    if (profile) {
      view.rider = {
        ...view.rider,
        vehicleType: profile.vehicleType,
        vehicleNo: profile.vehicleNo,
      };
    }
  }

  // The rating prompt needs to know whether this order was already reviewed
  // and whether the review window is still open.
  const review = await Review.findOne({ order: order._id })
    .select('restaurantRating riderRating comment createdAt')
    .lean();
  const settings = await getSettings(['reviewWindowDays']);
  const windowDays = Number(settings.reviewWindowDays) || 7;
  const deliveredAt = order.deliveredAt || order.updatedAt;
  view.review = review
    ? {
        restaurantRating: review.restaurantRating,
        riderRating: review.riderRating ?? null,
        comment: review.comment || '',
        createdAt: review.createdAt,
      }
    : null;
  view.reviewWindowOpen =
    order.status === ORDER_STATUS.DELIVERED &&
    Boolean(deliveredAt) &&
    Date.now() - new Date(deliveredAt).getTime() <= windowDays * 24 * 60 * 60 * 1000;

  return view;
}

export function cancelOrder(user, orderId, payload) {
  return transaction(() => cancelPlacedOrder(user, orderId, payload));
}

async function cancelPlacedOrder(user, orderId, payload) {
  const order = await Order.findOne({ _id: orderId, customer: user._id }).populate(
    'restaurant',
    'name owner'
  );
  if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');

  if (order.status !== ORDER_STATUS.PLACED) {
    throw new ApiError(
      400,
      'CANCEL_NOT_ALLOWED',
      'Orders can only be cancelled before the restaurant accepts them.'
    );
  }

  const reason = payload.reason || 'Cancelled by customer';
  applyStatus(order, ORDER_STATUS.CANCELLED, { by: 'customer', note: reason });
  order.cancelledBy = 'customer';
  const rider = order.rider;
  order.rider = null;
  order.cancelReason = reason;
  await order.save();

  await cancelDeliveryForOrder(order._id);

  afterCommit(() => {
    emitOrderStatus(order, ORDER_STATUS.CANCELLED);
    emitOrderCancelled(order, reason, order.cancelledAt, rider ? [rider] : []);
  });

  if (order.restaurant?.owner) {
    await createNotification(order.restaurant.owner, {
      type: 'order_cancelled',
      title: 'Order cancelled',
      body: `Order ${order.orderNo} was cancelled by the customer.`,
      data: { orderId: order._id, restaurantId: order.restaurant._id },
    });
  }

  return serializeOrder(order, { detail: true });
}

// Development only: moves READY -> PICKED_UP -> DELIVERED so tracking can be
// tested before the rider app exists. Blocked in production by the route.
export async function advanceDevOrder(user, orderId) {
  const order = await Order.findById(orderId).populate('restaurant', 'name');
  if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');

  if (user.role !== ROLES.ADMIN && String(order.customer) !== String(user._id)) {
    throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  }

  if (order.rider) {
    throw new ApiError(
      409,
      'DEV_RIDER_ASSIGNED',
      'A real rider is assigned to this order. Use the rider app to continue.'
    );
  }

  let next = null;
  if (order.status === ORDER_STATUS.READY) next = ORDER_STATUS.PICKED_UP;
  else if (order.status === ORDER_STATUS.PICKED_UP) next = ORDER_STATUS.DELIVERED;

  if (!next) {
    throw new ApiError(
      409,
      'DEV_ADVANCE_NOT_ALLOWED',
      'The dev simulator only moves an order from READY to PICKED_UP and then DELIVERED.'
    );
  }

  applyStatus(order, next, { by: 'rider', note: 'Simulated delivery (development)' });
  await order.save();

  emitOrderStatus(order, next);
  return serializeOrder(order, { detail: true });
}

export function serializeOrder(order, { detail = false } = {}) {
  const plain = order;
  const isPopulated = Boolean(plain.restaurant && typeof plain.restaurant.name === 'string');
  const restaurant = isPopulated
    ? {
        id: String(plain.restaurant._id),
        name: plain.restaurant.name,
        logoUrl: plain.restaurant.logoUrl || null,
        ...(detail
          ? { phone: plain.restaurant.phone || null, location: plain.restaurant.location || null }
          : {}),
      }
    : String(plain.restaurant);

  const riderUser =
    plain.rider && typeof plain.rider === 'object' && plain.rider.name !== undefined
      ? plain.rider
      : null;

  const base = {
    id: String(plain._id),
    orderNo: plain.orderNo,
    restaurant,
    status: plain.status,
    total: plain.pricing.total,
    cashToCollect: plain.cashToCollect,
    itemCount: (plain.items || []).reduce((sum, item) => sum + item.quantity, 0),
    placedAt: plain.placedAt || plain.createdAt,
  };

  if (!detail) return base;

  return {
    ...base,
    items: (plain.items || []).map((item) => ({
      name: item.name,
      variantName: item.variantName || null,
      addons: item.addons || [],
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
    })),
    pricing: plain.pricing,
    cashCollectedAt: plain.cashCollectedAt || null,
    address: plain.addressSnapshot,
    couponCode: plain.couponCode || null,
    instructions: plain.instructions || '',
    rider: riderUser
      ? { id: String(riderUser._id), name: riderUser.name || '', phone: riderUser.phone || '' }
      : null,
    deliveryOtp: plain.deliveryOtp || null,
    prepTimeMin: plain.prepTimeMin ?? null,
    timeline: plain.timeline || [],
    acceptedAt: plain.acceptedAt || null,
    readyAt: plain.readyAt || null,
    pickedUpAt: plain.pickedUpAt || null,
    deliveredAt: plain.deliveredAt || null,
    rejectedAt: plain.rejectedAt || null,
    rejectReason: plain.rejectReason || null,
    cancelledAt: plain.cancelledAt || null,
    cancelledBy: plain.cancelledBy || null,
    cancelReason: plain.cancelReason || null,
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
}
