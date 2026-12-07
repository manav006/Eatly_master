import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  listNearbyRestaurants,
  getRestaurantDetails,
  getRestaurantMenu,
  searchNearby,
  getHomeFeed,
} from './discovery.service.js';

export const listRestaurants = asyncHandler(async (req, res) => {
  const result = await listNearbyRestaurants({ ...req.query, user: req.user });
  res.status(200).json({ success: true, data: result.items, error: null, meta: result.meta });
});

export const getRestaurantDetailsController = asyncHandler(async (req, res) => {
  const restaurant = await getRestaurantDetails(req.params.id, { ...req.query, user: req.user });
  res.status(200).json({ success: true, data: restaurant, error: null, meta: null });
});

export const getRestaurantMenuController = asyncHandler(async (req, res) => {
  const categories = await getRestaurantMenu(req.params.id);
  res.status(200).json({ success: true, data: categories, error: null, meta: null });
});

export const searchController = asyncHandler(async (req, res) => {
  const result = await searchNearby(req.query);
  res.status(200).json({ success: true, data: result, error: null, meta: null });
});

export const getHomeFeedController = asyncHandler(async (req, res) => {
  const feed = await getHomeFeed(req.query);
  res.status(200).json({ success: true, data: feed, error: null, meta: null });
});
