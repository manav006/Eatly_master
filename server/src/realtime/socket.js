import { Server } from 'socket.io';
import { env, adminAuthAcceptable } from '../config/env.js';
import { DELIVERY_STATUS } from '../config/constants.js';
import { verifyAccessToken } from '../utils/token.js';
import { User } from '../modules/users/model.js';
import { Restaurant } from '../modules/restaurants/model.js';
import { Order } from '../modules/orders/model.js';
import { RiderProfile, Delivery } from '../modules/delivery/model.js';

const LOCATION_THROTTLE_MS = 2000;
const ACTIVE_DELIVERY_STATUSES = [
  DELIVERY_STATUS.ASSIGNED,
  DELIVERY_STATUS.REACHED_RESTAURANT,
  DELIVERY_STATUS.PICKED_UP,
];

let io = null;

function idOf(value) {
  return String(value?._id || value || '');
}

// Attach Socket.IO to the same HTTP server as Express.
export function initSocket(httpServer) {
  if (io) return io;

  io = new Server(httpServer, {
    cors: { origin: env.clientUrl, credentials: true },
  });

  // Every connection must present a valid JWT access token.
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('AUTH_REQUIRED'));
      const payload = verifyAccessToken(token);
      const user = await User.findById(payload.sub);
      if (!user || !user.isActive) return next(new Error('INVALID_TOKEN'));
      socket.data.user = user;
      socket.data.authMethod = payload.authMethod || 'fixed_otp';
      return next();
    } catch {
      return next(new Error('INVALID_TOKEN'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;

    socket.join(`user:${user._id}`);
    // Cover a block that committed between handshake authentication and room join.
    User.exists({ _id: user._id, isActive: true })
      .then(active => { if (!active) socket.disconnect(true); })
      .catch(() => socket.disconnect(true));
    if (user.role === 'admin' && adminAuthAcceptable(socket.data.authMethod)) {
      socket.join('admin');
    }

    // Restaurant room only when the user actually owns a restaurant.
    Restaurant.findOne({ owner: user._id })
      .select('_id')
      .then((restaurant) => {
        if (restaurant) socket.join(`restaurant:${restaurant._id}`);
      })
      .catch(() => {});

    // A customer may watch only their own order.
    socket.on('order:join', async (orderId, ack) => {
      try {
        const order = await Order.findOne({ _id: orderId, customer: user._id }).select('_id');
        if (order) socket.join(`order:${order._id}`);
        if (typeof ack === 'function') ack({ ok: Boolean(order) });
      } catch {
        if (typeof ack === 'function') ack({ ok: false });
      }
    });

    socket.on('order:leave', (orderId) => {
      socket.leave(`order:${orderId}`);
    });

    // Riders stream their GPS position while on a delivery. The ping is
    // throttled and forwarded only to the customer who owns the order.
    // Registered only when a rider profile exists for this account.
    RiderProfile.exists({ user: user._id })
      .then((hasProfile) => {
        if (!hasProfile) return;
        socket.on('rider:location', async (payload) => {
        const now = Date.now();
        if (socket.data.lastLocationAt && now - socket.data.lastLocationAt < LOCATION_THROTTLE_MS) {
          return;
        }
        const lat = Number(payload?.lat);
        const lng = Number(payload?.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
          return;
        }
        socket.data.lastLocationAt = now;

        try {
          await RiderProfile.updateOne(
            { user: user._id },
            {
              $set: {
                location: { type: 'Point', coordinates: [lng, lat] },
                lastSeenAt: new Date(now),
              },
            }
          );

          const delivery = await Delivery.findOne({
            rider: user._id,
            status: { $in: ACTIVE_DELIVERY_STATUSES },
          }).select('order');

          if (delivery && io) {
            io.to(`order:${delivery.order}`).emit('order:rider-location', {
              orderId: String(delivery.order),
              lat,
              lng,
              heading: Number(payload?.heading) || 0,
              at: new Date(now),
            });
          }
        } catch {
          // A bad ping must never crash the socket.
        }
        });
      })
      .catch(() => {});
  });

  return io;
}

export function getIO() {
  return io;
}

export function emitNewOrder(order, at = new Date()) {
  if (!io) return;
  io.to(`restaurant:${idOf(order.restaurant)}`).emit('order:new', {
    orderId: idOf(order._id),
    orderNo: order.orderNo,
    status: order.status,
    at,
  });
}

export function emitOrderStatus(order, status, at = new Date()) {
  if (!io) return;
  const payload = { orderId: idOf(order._id), status, at };
  io.to(`user:${idOf(order.customer)}`).emit('order:status', payload);
  io.to(`restaurant:${idOf(order.restaurant)}`).emit('order:status', payload);
  io.to('admin').emit('order:status', payload);
  io.to(`order:${idOf(order._id)}`).emit('order:status', payload);
}

export function emitOrderCancelled(order, reason, at = new Date(), riders = []) {
  if (!io) return;
  const payload = {
    orderId: idOf(order._id),
    status: 'CANCELLED',
    reason: reason || '',
    at,
  };
  const rooms = ['admin', `user:${idOf(order.customer)}`, `restaurant:${idOf(order.restaurant)}`,
    `order:${idOf(order._id)}`, ...riders.map(rider => `user:${idOf(rider)}`)];
  io.to(rooms).emit('order:cancelled', payload);
}

export function emitRiderOffer(riderUserId, offer) {
  if (!io) return;
  io.to(`user:${idOf(riderUserId)}`).emit('rider:offer', offer);
}

export function emitRiderDeliveryAssigned(riderUserId, payload) {
  if (!io) return;
  io.to(`user:${idOf(riderUserId)}`).emit('rider:delivery-assigned', payload);
}

export function emitRiderAssigned(order, riderUser, profile) {
  if (!io) return;
  const payload = {
    orderId: idOf(order._id),
    status: order.status,
    at: new Date(),
    rider: {
      id: idOf(riderUser._id),
      name: riderUser.name || 'Delivery partner',
      phone: riderUser.phone || '',
      vehicleType: profile?.vehicleType || '',
      vehicleNo: profile?.vehicleNo || '',
    },
  };
  io.to(`user:${idOf(order.customer)}`).emit('order:status', payload);
  io.to(`restaurant:${idOf(order.restaurant)}`).emit('order:status', payload);
  io.to('admin').emit('order:status', payload);
}

export function emitAdminRiderAlert(payload) {
  if (!io) return;
  io.to('admin').emit('admin:rider-alert', payload);
}

export function emitNotification(userId, notification) {
  if (!io) return;
  io.to(`user:${idOf(userId)}`).emit('notification:new', notification);
}
