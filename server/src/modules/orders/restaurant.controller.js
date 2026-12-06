import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  listRestaurantOrders,
  getRestaurantOrder,
  acceptOrder,
  rejectOrder,
  markPreparing,
  markReady,
} from './restaurant.service.js';

export const getOrders = asyncHandler(async (req, res) => {
  const data = await listRestaurantOrders(req.user, req.query);
  res.status(200).json({ success: true, data: data.items, error: null, meta: data.meta });
});

export const getOrderById = asyncHandler(async (req, res) => {
  const data = await getRestaurantOrder(req.user, req.params.orderId);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const postAccept = asyncHandler(async (req, res) => {
  const data = await acceptOrder(req.user, req.params.orderId, req.body);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const postReject = asyncHandler(async (req, res) => {
  const data = await rejectOrder(req.user, req.params.orderId, req.body);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const postPreparing = asyncHandler(async (req, res) => {
  const data = await markPreparing(req.user, req.params.orderId);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const postReady = asyncHandler(async (req, res) => {
  const data = await markReady(req.user, req.params.orderId);
  res.status(200).json({ success: true, data, error: null, meta: null });
});
