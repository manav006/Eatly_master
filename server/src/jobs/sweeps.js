import { transaction } from '../utils/transaction.js';
import cron from 'node-cron';
import { ORDER_STATUS } from '../config/constants.js';
import { getSetting } from '../modules/settings/service.js';
import { Order } from '../modules/orders/model.js';
import { emitOrderStatus } from '../realtime/socket.js';
import { createNotification } from '../modules/notifications/service.js';
import { cancelDeliveryForOrder, expireOffersAndReassign } from '../modules/delivery/assignment.service.js';

const AUTO_REJECT_REASON = 'Restaurant did not respond';
let task = null;
let riderTask = null;

// One runner per sweep in this process. If a run is slower than the cron
// interval, the next tick is skipped instead of processing orders twice.
const running = { accept: false, rider: false };
async function runExclusive(name, operation) {
  if (running[name]) return null;
  running[name] = true;
  try {
    return await operation();
  } finally {
    running[name] = false;
  }
}

export function isSweepRunning(name) {
  return Boolean(running[name]);
}

// Auto-reject orders the restaurant did not answer in time.
// Safe to run twice: the update only applies while the order is still PLACED.
export function sweepStaleOrders(now = new Date()) {
  return runExclusive('accept', () => sweepStaleOrdersOnce(now));
}

async function sweepStaleOrdersOnce(now) {
  const acceptTimeoutMin = Number(await getSetting('acceptTimeoutMin')) || 3;
  const cutoff = new Date(now.getTime() - acceptTimeoutMin * 60 * 1000);

  const stale = await Order.find({
    status: ORDER_STATUS.PLACED,
    placedAt: { $lte: cutoff },
  })
    .select('_id')
    .lean();

  let rejected = 0;
  for (const staleOrder of stale) {
    const order = await transaction(async () => {
      const rejectedOrder = await Order.findOneAndUpdate(
        { _id: staleOrder._id, status: ORDER_STATUS.PLACED },
        {
          $set: {
            status: ORDER_STATUS.REJECTED,
            rider: null,
            rejectedAt: now,
            rejectReason: AUTO_REJECT_REASON,
          },
          $push: {
            timeline: {
              status: ORDER_STATUS.REJECTED,
              by: 'system',
              note: AUTO_REJECT_REASON,
              at: now,
            },
          },
        },
        { new: true }
      );
      if (rejectedOrder) await cancelDeliveryForOrder(rejectedOrder._id, now);
      return rejectedOrder;
    });

    if (order) {
      rejected += 1;
      emitOrderStatus(order, ORDER_STATUS.REJECTED, now);
      await createNotification(order.customer, {
        type: 'order_rejected',
        title: 'Order rejected',
        body: 'The restaurant did not respond in time. Your order was rejected.',
        data: { orderId: order._id, restaurantId: order.restaurant },
      });
    }
  }

  return rejected;
}

// Expire old rider offers and retry assignment (every 15 seconds).
export function sweepRiderOffers(now = new Date()) {
  return runExclusive('rider', () => expireOffersAndReassign(now));
}

export function startSweeps() {
  if (task) return task;
  task = cron.schedule('*/30 * * * * *', () => {
    sweepStaleOrders().catch((error) => {
      console.warn('[sweeps] accept-timeout sweep failed:', error.message);
    });
  });
  riderTask = cron.schedule('*/15 * * * * *', () => {
    sweepRiderOffers().catch((error) => {
      console.warn('[sweeps] rider offer sweep failed:', error.message);
    });
  });
  return task;
}

export function stopSweeps() {
  if (task) {
    task.stop();
    task = null;
  }
  if (riderTask) {
    riderTask.stop();
    riderTask = null;
  }
}
