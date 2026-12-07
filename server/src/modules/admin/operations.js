import { ApiError } from '../../utils/ApiError.js';
import { Order } from '../orders/model.js';
import { applyStatus } from '../orders/stateMachine.js';
import { serializeOrder } from '../orders/service.js';
import { Delivery, RiderProfile } from '../delivery/model.js';
import { ensureDeliveryForOrder, assignNearestRider, cancelDeliveryForOrder } from '../delivery/assignment.service.js';
import { User } from '../users/model.js';
import { Restaurant } from '../restaurants/model.js';
import { serializeRestaurant } from '../restaurants/service.js';
import { Setting } from '../settings/model.js';
import { getSettings } from '../settings/service.js';
import { getIO, emitOrderStatus, emitOrderCancelled } from '../../realtime/socket.js';
import { createNotification } from '../notifications/service.js';
import { settingsLimits } from './filters.js';

export const readSettings = () => getSettings(Object.keys(settingsLimits));

export async function updateSettings(patch) {
  const oldValues = await getSettings(Object.keys(patch));
  await Setting.bulkWrite(Object.entries(patch).map(([key, value]) => ({
    updateOne: { filter: { key }, update: { $set: { value } }, upsert: true },
  })));
  return { data: await readSettings(), details: { oldValues, newValues: patch } };
}

export async function setUserActive(id, active) {
  const user = await User.findById(id).select('role phone name email isActive');
  if (!user) throw new ApiError(404, 'USER_NOT_FOUND', 'User not found.');
  if (!active && user.role === 'admin') throw new ApiError(403, 'ADMIN_PROTECTED', 'Admin accounts cannot be blocked.');
  user.isActive = active;
  await user.save();
  if (!active && user.role === 'rider') await RiderProfile.updateOne({ user: id }, { isOnline: false });
  return { data: user, afterCommit: () => {
    if (!active) getIO()?.in('user:' + id).disconnectSockets(true);
  } };
}

export async function changeRestaurant(id, commissionPct) {
  const restaurant = await Restaurant.findById(id);
  if (!restaurant) throw new ApiError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant not found.');
  if (commissionPct !== undefined) restaurant.commissionPct = commissionPct;
  else {
    if (restaurant.status !== 'suspended') throw new ApiError(409, 'NOT_SUSPENDED', 'Restaurant must be suspended.');
    restaurant.status = 'approved';
  }
  await restaurant.save();
  return { data: serializeRestaurant(restaurant) };
}

async function findOrder(id) {
  const order = await Order.findById(id).populate('restaurant', 'name phone address location owner');
  if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  return order;
}

function involvedRiders(delivery) {
  const pending = delivery?.offers.filter(o => o.response === 'pending').map(o => o.rider) || [];
  if (delivery?.rider) pending.push(delivery.rider);
  return pending;
}

export async function cancel(id, reason) {
  const order = await findOrder(id);
  applyStatus(order, 'CANCELLED', { by: 'admin', note: reason });
  const riders = involvedRiders(await Delivery.findOne({ order: id }));
  if (order.rider) riders.push(order.rider);
  order.cancelReason = reason;
  order.rider = null;
  await order.save();
  await cancelDeliveryForOrder(id);

  await createNotification(order.customer, {
    type: 'order_cancelled',
    title: 'Order cancelled by Eatly',
    body: `Your order ${order.orderNo} was cancelled. Reason: ${reason}`,
    data: { orderId: order._id, restaurantId: order.restaurant?._id },
  });
  if (order.restaurant?.owner) {
    await createNotification(order.restaurant.owner, {
      type: 'order_cancelled',
      title: 'Order cancelled',
      body: `Order ${order.orderNo} was cancelled by Eatly support.`,
      data: { orderId: order._id, restaurantId: order.restaurant._id },
    });
  }
  for (const rider of [...new Set(riders.map(String))]) {
    await createNotification(rider, {
      type: 'delivery_cancelled',
      title: 'Delivery cancelled',
      body: `Order ${order.orderNo} was cancelled. You are free for another delivery.`,
      data: { orderId: order._id, restaurantId: order.restaurant?._id },
    });
  }

  return { data: serializeOrder(order, { detail: true }), afterCommit: () => {
    emitOrderStatus(order, order.status);
    emitOrderCancelled(order, reason, order.cancelledAt, riders);
  } };
}

export async function reassignOrder(id, riderId) {
  const order = await findOrder(id);
  if (!['PLACED', 'ACCEPTED', 'PREPARING', 'READY', 'RIDER_ASSIGNED'].includes(order.status)) {
    throw new ApiError(409, 'REASSIGN_NOT_ALLOWED', 'Only active orders before pickup can be reassigned.');
  }
  let preferred = null;
  if (riderId) {
    preferred = await RiderProfile.findOne({ $or: [{ _id: riderId }, { user: riderId }], isOnline: true, kycStatus: 'approved' });
    if (!preferred) throw new ApiError(409, 'RIDER_UNAVAILABLE', 'Choose an approved online rider.');
  }
  const delivery = await ensureDeliveryForOrder(order);
  const previous = involvedRiders(delivery);
  delivery.rider = null;
  delivery.status = 'searching';
  delivery.reassignedAt = new Date();
  delivery.searchStartedAt = delivery.reassignedAt;
  delivery.assignedAt = delivery.reachedRestaurantAt = delivery.alertedAt = null;
  for (const offer of delivery.offers) {
    if (offer.response === 'pending') offer.response = 'expired';
  }
  await delivery.save();
  order.rider = null;
  if (order.status === 'RIDER_ASSIGNED') order.status = 'READY';
  order.timeline.push({ status: order.status, by: 'admin', note: 'Restarted rider assignment' });
  await order.save();
  const offer = await assignNearestRider(delivery._id, new Date(), preferred?.user, previous);
  for (const rider of [...new Set(previous.map(String))]) {
    await createNotification(rider, {
      type: 'delivery_reassigned',
      title: 'Delivery reassigned',
      body: `Order ${order.orderNo} was reassigned to another delivery partner.`,
      data: { orderId: order._id, restaurantId: order.restaurant?._id },
    });
  }
  return { data: { deliveryId: delivery._id, offer }, afterCommit: () => {
    emitOrderStatus(order, order.status);
    for (const rider of previous) getIO()?.to('user:' + rider).emit('rider:assignment-ended', { orderId: id, deliveryId: delivery._id });
  } };
}
