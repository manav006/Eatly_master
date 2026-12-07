import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  quoteOrder,
  createOrder,
  listOrders,
  getOrder,
  cancelOrder,
} from './service.js';
import { reorderOrder } from './reorder.service.js';

export const postQuote = asyncHandler(async (req, res) => {
  const data = await quoteOrder(req.user, req.body);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const postOrder = asyncHandler(async (req, res) => {
  const data = await createOrder(req.user, req.body);
  res.status(201).json({ success: true, data, error: null, meta: null });
});

export const getOrders = asyncHandler(async (req, res) => {
  const data = await listOrders(req.user, req.query);
  res.status(200).json({ success: true, data: data.items, error: null, meta: data.meta });
});

export const getOrderById = asyncHandler(async (req, res) => {
  const data = await getOrder(req.user, req.params.orderId);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const postOrderCancel = asyncHandler(async (req, res) => {
  const data = await cancelOrder(req.user, req.params.orderId, req.body);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const postReorder = asyncHandler(async (req, res) => {
  const data = await reorderOrder(req.user, req.params.orderId, req.body);
  res.status(200).json({ success: true, data, error: null, meta: null });
});
