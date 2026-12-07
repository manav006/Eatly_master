import { asyncHandler } from '../../utils/asyncHandler.js';
import { addFavorite, removeFavorite, listFavorites } from './service.js';

export const postFavorite = asyncHandler(async (req, res) => {
  const data = await addFavorite(req.user, req.params.restaurantId);
  res.json({ success: true, data, error: null, meta: null });
});

export const deleteFavorite = asyncHandler(async (req, res) => {
  const data = await removeFavorite(req.user, req.params.restaurantId);
  res.json({ success: true, data, error: null, meta: null });
});

export const getFavorites = asyncHandler(async (req, res) => {
  const { items } = await listFavorites(req.user, req.query);
  res.json({ success: true, data: items, error: null, meta: null });
});
