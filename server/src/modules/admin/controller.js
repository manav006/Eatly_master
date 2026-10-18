import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  listRestaurants,
  getRestaurantForAdmin,
  approve,
  reject,
  suspend,
} from './service.js';

export const getRestaurants = asyncHandler(async (req, res) => {
  const { status, q, page, limit } = req.query;
  const { items, total } = await listRestaurants({ status, q, page, limit });
  res.status(200).json({
    success: true,
    data: items,
    error: null,
    meta: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  });
});

export const getRestaurant = asyncHandler(async (req, res) => {
  const data = await getRestaurantForAdmin(req.params.restaurantId);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const approveRestaurantController = asyncHandler(async (req, res) => {
  const data = await approve(req.params.restaurantId, req.body.commissionPct);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const rejectRestaurantController = asyncHandler(async (req, res) => {
  const data = await reject(req.params.restaurantId, req.body.reason);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const suspendRestaurantController = asyncHandler(async (req, res) => {
  const data = await suspend(req.params.restaurantId);
  res.status(200).json({ success: true, data, error: null, meta: null });
});
