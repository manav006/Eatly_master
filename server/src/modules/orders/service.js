import crypto from 'node:crypto';
import { Cart } from '../cart/model.js';
import { Restaurant } from '../restaurants/model.js';
import { ApiError } from '../../utils/ApiError.js';
import { haversineKm, round1 } from '../../utils/geo.js';
import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from '../../config/constants.js';
import { getSetting } from '../settings/service.js';
import { isOpenRightNow } from '../restaurants/discovery.service.js';
import { resolveCartItems, requireUsableCart, computeBill } from './pricing.js';
import { validateCouponForCart, serializeCoupon } from '../coupons/service.js';
import { assertTransition } from './stateMachine.js';
import { Order } from './model.js';
import {
  initiateGatewayPayment,
  refundOrderPayment,
} from '../payments/service.js';

const SETTING_KEYS = [
  'serviceRadiusKm',
  'minOrder',
  'deliveryFeeBase',
  'deliveryFeeBaseKm',
  'deliveryFeePerExtraKm',
  'freeDeliveryAbove',
  'platformFee',
  'codEnabled',
];

async function loadPricingSettings() {
  const values = await Promise.all(SETTING_KEYS.map((key) => getSetting(key)));
  return Object.fromEntries(SETTING_KEYS.map((key, index) => [key, values[index]]));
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
    codEnabled: Boolean(context.settings.codEnabled),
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

  const isCod = payload.paymentMethod === PAYMENT_METHOD.COD;
  if (isCod && !context.settings.codEnabled) {
    throw new ApiError(400, 'COD_DISABLED', 'Cash on Delivery is currently disabled.');
  }

  const status = isCod ? ORDER_STATUS.PLACED : ORDER_STATUS.PAYMENT_PENDING;
  const paymentStatus = isCod ? PAYMENT_STATUS.COD_PENDING : PAYMENT_STATUS.PENDING;
  const placedAt = new Date();

  const order = await Order.create({
    orderNo: generateOrderNo(),
    customer: user._id,
    restaurant: context.restaurant._id,
    status,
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
    paymentMethod: payload.paymentMethod,
    paymentStatus,
    coupon: context.coupon ? context.coupon._id : null,
    couponCode: context.coupon ? context.coupon.code : null,
    instructions: payload.instructions || '',
    placedAt,
    timeline: [
      isCod
        ? { status: ORDER_STATUS.PLACED, by: 'customer', note: 'Order placed (Cash on Delivery)', at: placedAt }
        : { status: ORDER_STATUS.PAYMENT_PENDING, by: 'customer', note: 'Waiting for payment', at: placedAt },
    ],
  });

  let payment = null;
  if (!isCod) {
    payment = await initiateGatewayPayment(order);
  } else {
    await Cart.deleteOne({ user: user._id });
  }

  return {
    order: serializeOrder(order, { detail: true }),
    payment,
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
    .populate('restaurant', 'name logoUrl phone')
    .lean();
  if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  return serializeOrder(order, { detail: true });
}

export async function cancelOrder(user, orderId, payload) {
  const order = await Order.findOne({ _id: orderId, customer: user._id }).populate(
    'restaurant',
    'name'
  );
  if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');

  const cancellable = [
    ORDER_STATUS.PAYMENT_PENDING,
    ORDER_STATUS.PAYMENT_FAILED,
    ORDER_STATUS.PLACED,
  ];
  if (!cancellable.includes(order.status)) {
    throw new ApiError(
      400,
      'CANCEL_NOT_ALLOWED',
      'Orders can only be cancelled before the restaurant accepts them.'
    );
  }
  assertTransition(order.status, ORDER_STATUS.CANCELLED);

  if (order.paymentStatus === PAYMENT_STATUS.PAID) {
    await refundOrderPayment(order, { reason: payload.reason || 'Cancelled by customer' });
  }

  order.status = ORDER_STATUS.CANCELLED;
  order.cancelledBy = 'customer';
  order.cancelReason = payload.reason || 'Cancelled by customer';
  order.timeline.push({
    status: ORDER_STATUS.CANCELLED,
    by: 'customer',
    note: order.cancelReason,
    at: new Date(),
  });
  await order.save();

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
        ...(detail ? { phone: plain.restaurant.phone || null } : {}),
      }
    : String(plain.restaurant);

  const base = {
    id: String(plain._id),
    orderNo: plain.orderNo,
    restaurant,
    status: plain.status,
    paymentMethod: plain.paymentMethod,
    paymentStatus: plain.paymentStatus,
    total: plain.pricing.total,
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
    address: plain.addressSnapshot,
    couponCode: plain.couponCode || null,
    instructions: plain.instructions || '',
    prepTimeMin: plain.prepTimeMin ?? null,
    timeline: plain.timeline || [],
    cancelReason: plain.cancelReason || null,
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
}
