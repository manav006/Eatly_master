import { ApiError } from '../../utils/ApiError.js';
import { ORDER_STATUS } from '../../config/constants.js';
import { getSetting } from '../settings/service.js';
import { getOwnRestaurantOrThrow } from '../restaurants/service.js';
import { applyStatus } from './stateMachine.js';
import { Order } from './model.js';
import { Delivery } from '../delivery/model.js';
import { serializeOrder } from './service.js';
import { emitOrderStatus } from '../../realtime/socket.js';
import { createNotification } from '../notifications/service.js';
import {
  startAssignmentForOrder,
  cancelDeliveryForOrder,
} from '../delivery/assignment.service.js';

async function ownRestaurant(user) {
  return getOwnRestaurantOrThrow(user);
}

function orderFilter(restaurantId, query = {}) {
  const filter = { restaurant: restaurantId };
  if (query.status) filter.status = query.status;
  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) filter.createdAt.$gte = query.from;
    if (query.to) filter.createdAt.$lte = query.to;
  }
  return filter;
}

export async function listRestaurantOrders(user, query) {
  const restaurant = await ownRestaurant(user);
  const filter = orderFilter(restaurant._id, query);
  const [orders, total, acceptTimeoutMin] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate('restaurant', 'name logoUrl')
      .populate('rider', 'name phone')
      .lean(),
    Order.countDocuments(filter),
    getSetting('acceptTimeoutMin'),
  ]);

  const deliveries = await Delivery.find({ order: { $in: orders.map((order) => order._id) } })
    .select('order status reachedRestaurantAt')
    .lean();
  const deliveryByOrder = new Map(deliveries.map((delivery) => [String(delivery.order), delivery]));

  return {
    items: orders.map((order) => {
      const view = serializeOrder(order, { detail: true });
      const delivery = deliveryByOrder.get(String(order._id));
      view.delivery = delivery
        ? { status: delivery.status, reachedRestaurantAt: delivery.reachedRestaurantAt }
        : null;
      return view;
    }),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
      acceptTimeoutMin: Number(acceptTimeoutMin) || 3,
    },
  };
}

export async function getRestaurantOrder(user, orderId) {
  const restaurant = await ownRestaurant(user);
  const order = await Order.findOne({ _id: orderId, restaurant: restaurant._id })
    .populate('restaurant', 'name logoUrl')
    .populate('rider', 'name phone')
    .lean();
  if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');

  const view = serializeOrder(order, { detail: true });
  const delivery = await Delivery.findOne({ order: order._id })
    .select('status reachedRestaurantAt')
    .lean();
  view.delivery = delivery
    ? { status: delivery.status, reachedRestaurantAt: delivery.reachedRestaurantAt }
    : null;
  return view;
}

async function transition(user, orderId, to, { note = '', prepTimeMin } = {}) {
  const restaurant = await ownRestaurant(user);
  const order = await Order.findOne({ _id: orderId, restaurant: restaurant._id });
  if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');

  applyStatus(order, to, { by: 'restaurant', note });
  if (to === ORDER_STATUS.ACCEPTED && prepTimeMin) order.prepTimeMin = prepTimeMin;
  await order.save();

  emitOrderStatus(order, to);

  const messages = {
    [ORDER_STATUS.ACCEPTED]: {
      type: 'order_accepted',
      title: 'Order accepted',
      body: `${restaurant.name} accepted your order.${
        prepTimeMin ? ` Estimated prep time: ${prepTimeMin} min.` : ''
      }`,
    },
    [ORDER_STATUS.REJECTED]: {
      type: 'order_rejected',
      title: 'Order rejected',
      body: `${restaurant.name} could not accept your order. Reason: ${note || 'Not provided'}`,
    },
    [ORDER_STATUS.PREPARING]: {
      type: 'order_preparing',
      title: 'Your food is being prepared',
      body: `${restaurant.name} started preparing your order.`,
    },
    [ORDER_STATUS.READY]: {
      type: 'order_ready',
      title: 'Your order is ready',
      body: `${restaurant.name} marked your order ready for pickup.`,
    },
  };
  const message = messages[to];
  if (message) {
    await createNotification(order.customer, {
      ...message,
      data: { orderId: order._id, restaurantId: restaurant._id },
    });
  }

  if (to === ORDER_STATUS.REJECTED && order.rider) {
    await createNotification(order.rider, {
      type: 'delivery_cancelled',
      title: 'Delivery cancelled',
      body: `Order ${order.orderNo} was rejected by the restaurant.`,
      data: { orderId: order._id, restaurantId: restaurant._id },
    });
  }

  // Start looking for a rider as soon as the restaurant accepts.
  if (to === ORDER_STATUS.ACCEPTED) {
    try {
      await startAssignmentForOrder(order._id);
    } catch (error) {
      console.warn('[delivery] Could not start rider assignment:', error.message);
    }
  }
  if (to === ORDER_STATUS.REJECTED) {
    await cancelDeliveryForOrder(order._id);
  }

  return serializeOrder(order, { detail: true });
}

export function acceptOrder(user, orderId, { prepTimeMin }) {
  return transition(user, orderId, ORDER_STATUS.ACCEPTED, {
    note: `Accepted with ${prepTimeMin} min prep time`,
    prepTimeMin,
  });
}

export function rejectOrder(user, orderId, { reason }) {
  return transition(user, orderId, ORDER_STATUS.REJECTED, { note: reason });
}

export function markPreparing(user, orderId) {
  return transition(user, orderId, ORDER_STATUS.PREPARING, { note: 'Preparing your food' });
}

export function markReady(user, orderId) {
  return transition(user, orderId, ORDER_STATUS.READY, { note: 'Food is ready for pickup' });
}
