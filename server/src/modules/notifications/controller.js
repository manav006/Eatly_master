import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  listNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
} from './service.js';

export const getNotifications = asyncHandler(async (req, res) => {
  const { items, meta } = await listNotifications(req.user, req.query);
  res.json({ success: true, data: items, error: null, meta });
});

export const getUnreadCountController = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getUnreadCount(req.user), error: null, meta: null });
});

export const patchNotificationRead = asyncHandler(async (req, res) => {
  const data = await markNotificationRead(req.user, req.params.id);
  res.json({ success: true, data, error: null, meta: null });
});

export const postReadAll = asyncHandler(async (req, res) => {
  const data = await markAllNotificationsRead(req.user);
  res.json({ success: true, data, error: null, meta: null });
});
