import { ApiError } from '../../utils/ApiError.js';
import { afterCommit } from '../../utils/transaction.js';
import { emitNotification } from '../../realtime/socket.js';
import { User } from '../users/model.js';
import { Notification } from './model.js';

export function serializeNotification(notification) {
  const plain = notification.toObject ? notification.toObject() : notification;
  return {
    id: String(plain._id),
    type: plain.type,
    title: plain.title,
    body: plain.body || '',
    data: {
      orderId: plain.data?.orderId ? String(plain.data.orderId) : null,
      restaurantId: plain.data?.restaurantId ? String(plain.data.restaurantId) : null,
    },
    isRead: Boolean(plain.isRead),
    createdAt: plain.createdAt,
  };
}

// Placeholder for web push (FCM) - intentionally does nothing for now.
// The notification is still stored and delivered over Socket.IO.
export async function sendPush() {
  return null;
}

export async function createNotification(userId, payload) {
  if (!userId) return null;
  const notification = await Notification.create({
    user: userId,
    type: payload.type,
    title: payload.title,
    body: payload.body || '',
    data: {
      orderId: payload.data?.orderId || null,
      restaurantId: payload.data?.restaurantId || null,
      demo: Boolean(payload.data?.demo),
    },
  });

  const view = serializeNotification(notification);
  afterCommit(() => {
    emitNotification(userId, view);
    sendPush(userId, view).catch(() => {});
  });
  return notification;
}

export async function notifyAdmins(payload) {
  const admins = await User.find({ role: 'admin', isActive: true }).select('_id').lean();
  for (const admin of admins) {
    await createNotification(admin._id, payload);
  }
}

export async function listNotifications(user, query) {
  const filter = { user: user._id };
  if (query.unread) filter.isRead = false;

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: user._id, isRead: false }),
  ]);

  return {
    items: items.map(serializeNotification),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
      unreadCount,
    },
  };
}

export async function getUnreadCount(user) {
  return { count: await Notification.countDocuments({ user: user._id, isRead: false }) };
}

export async function markNotificationRead(user, notificationId) {
  const notification = await Notification.findOneAndUpdate(
    { _id: notificationId, user: user._id },
    { $set: { isRead: true } },
    { new: true }
  );
  if (!notification) {
    throw new ApiError(404, 'NOTIFICATION_NOT_FOUND', 'That notification does not exist.');
  }
  return serializeNotification(notification);
}

export async function markAllNotificationsRead(user) {
  const result = await Notification.updateMany(
    { user: user._id, isRead: false },
    { $set: { isRead: true } }
  );
  return { updated: result.modifiedCount };
}
