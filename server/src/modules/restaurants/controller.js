import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  registerRestaurant,
  getOwnRestaurantOrThrow,
  updateOwnRestaurant,
  updateHours,
  attachDocuments,
  serializeRestaurant,
} from './service.js';

export const registerRestaurantController = asyncHandler(async (req, res) => {
  const restaurant = await registerRestaurant(req.user, req.body);
  res.status(201).json({
    success: true,
    data: { restaurant: serializeRestaurant(restaurant), role: req.user.role },
    error: null,
    meta: null,
  });
});

export const getMyRestaurant = asyncHandler(async (req, res) => {
  const restaurant = await getOwnRestaurantOrThrow(req.user);
  res.status(200).json({ success: true, data: serializeRestaurant(restaurant), error: null, meta: null });
});

export const updateMyRestaurant = asyncHandler(async (req, res) => {
  const restaurant = await updateOwnRestaurant(req.user, req.body);
  res.status(200).json({ success: true, data: serializeRestaurant(restaurant), error: null, meta: null });
});

export const putMyHours = asyncHandler(async (req, res) => {
  const restaurant = await updateHours(req.user, req.body.hours);
  res.status(200).json({ success: true, data: serializeRestaurant(restaurant), error: null, meta: null });
});

export const attachMyDocuments = asyncHandler(async (req, res) => {
  const restaurant = await attachDocuments(req.user, req.body);
  res.status(200).json({ success: true, data: serializeRestaurant(restaurant), error: null, meta: null });
});
