import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  createReview,
  listRestaurantReviews,
  listOwnRestaurantReviews,
  replyToReview,
} from './service.js';

export const postOrderReview = asyncHandler(async (req, res) => {
  const data = await createReview(req.user, req.params.orderId, req.body);
  res.status(201).json({ success: true, data, error: null, meta: null });
});

export const getRestaurantReviews = asyncHandler(async (req, res) => {
  const { items, meta } = await listRestaurantReviews(req.params.restaurantId, req.query);
  res.json({ success: true, data: items, error: null, meta });
});

export const getPortalReviews = asyncHandler(async (req, res) => {
  const { data, meta } = await listOwnRestaurantReviews(req.user, req.query);
  res.json({ success: true, data, error: null, meta });
});

export const postReply = asyncHandler(async (req, res) => {
  const data = await replyToReview(req.user, req.params.id, req.body.reply);
  res.json({ success: true, data, error: null, meta: null });
});
