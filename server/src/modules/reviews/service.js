import mongoose from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { publicCustomerName, sanitizePlainText } from '../../utils/text.js';
import { transaction } from '../../utils/transaction.js';
import { ORDER_STATUS, RESTAURANT_STATUS } from '../../config/constants.js';
import { getSetting } from '../settings/service.js';
import { Order } from '../orders/model.js';
import { Restaurant } from '../restaurants/model.js';
import { getOwnRestaurantOrThrow } from '../restaurants/service.js';
import { Review } from './model.js';
import { applyReviewRatings } from './rating.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function objectIdOr404(value, code, message) {
  if (!mongoose.isValidObjectId(value)) throw new ApiError(404, code, message);
}

export function serializeReview(review, { forAdmin = false } = {}) {
  const plain = review.toObject ? review.toObject() : review;
  const customer = plain.customer && typeof plain.customer === 'object' ? plain.customer : null;
  const restaurant = plain.restaurant && typeof plain.restaurant === 'object' ? plain.restaurant : null;
  const order = plain.order && typeof plain.order === 'object' ? plain.order : null;

  const base = {
    id: String(plain._id),
    restaurantRating: plain.restaurantRating,
    riderRating: plain.riderRating ?? null,
    comment: plain.comment || '',
    restaurantReply: plain.restaurantReply || '',
    restaurantReplyAt: plain.restaurantReplyAt || null,
    customerName: publicCustomerName(customer?.name),
    createdAt: plain.createdAt,
  };

  if (!forAdmin) return base;

  return {
    ...base,
    isHidden: Boolean(plain.isHidden),
    hiddenAt: plain.hiddenAt || null,
    customer: customer
      ? { id: String(customer._id), name: customer.name || '', phone: customer.phone || '' }
      : null,
    restaurant: restaurant
      ? { id: String(restaurant._id), name: restaurant.name || '' }
      : String(plain.restaurant),
    order: order ? { id: String(order._id), orderNo: order.orderNo || '' } : String(plain.order),
  };
}

export async function createReview(user, orderId, payload) {
  objectIdOr404(orderId, 'ORDER_NOT_FOUND', 'Order not found.');

  const order = await Order.findOne({ _id: orderId, customer: user._id });
  if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');

  if (order.status !== ORDER_STATUS.DELIVERED) {
    throw new ApiError(400, 'REVIEW_NOT_ALLOWED', 'You can rate an order only after it is delivered.');
  }

  const windowDays = Number(await getSetting('reviewWindowDays')) || 7;
  const deliveredAt = order.deliveredAt || order.updatedAt;
  if (!deliveredAt || Date.now() - new Date(deliveredAt).getTime() > windowDays * DAY_MS) {
    throw new ApiError(
      400,
      'REVIEW_WINDOW_CLOSED',
      `The rating window for this order has closed (${windowDays} days after delivery).`
    );
  }

  if (payload.riderRating !== undefined && !order.rider) {
    throw new ApiError(400, 'NO_RIDER', 'This order had no delivery partner to rate.');
  }

  const existing = await Review.findOne({ order: order._id }).select('_id').lean();
  if (existing) {
    throw new ApiError(409, 'REVIEW_EXISTS', 'You already rated this order.');
  }

  try {
    const review = await transaction(async () => {
      const created = await Review.create({
        order: order._id,
        customer: user._id,
        restaurant: order.restaurant,
        rider: order.rider || null,
        restaurantRating: payload.restaurantRating,
        riderRating: order.rider ? payload.riderRating ?? null : null,
        comment: sanitizePlainText(payload.comment, 500),
      });
      await applyReviewRatings(created, 1);
      return created;
    });
    return serializeReview(review);
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, 'REVIEW_EXISTS', 'You already rated this order.');
    }
    throw error;
  }
}

async function approvedRestaurantOr404(restaurantId) {
  objectIdOr404(restaurantId, 'RESTAURANT_NOT_FOUND', 'That restaurant does not exist.');
  const restaurant = await Restaurant.findOne({
    _id: restaurantId,
    status: RESTAURANT_STATUS.APPROVED,
  }).lean();
  if (!restaurant) {
    throw new ApiError(404, 'RESTAURANT_NOT_FOUND', 'That restaurant does not exist.');
  }
  return restaurant;
}

// Public: only visible reviews, newest first, masked customer names.
export async function listRestaurantReviews(restaurantId, query) {
  const restaurant = await approvedRestaurantOr404(restaurantId);
  const filter = { restaurant: restaurant._id, isHidden: false };

  const [items, total] = await Promise.all([
    Review.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate('customer', 'name')
      .lean(),
    Review.countDocuments(filter),
  ]);

  return {
    items: items.map((review) => serializeReview(review)),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
      ratingAvg: restaurant.ratingAvg,
      ratingCount: restaurant.ratingCount,
    },
  };
}

// Restaurant portal: own restaurant only, hidden reviews flagged.
export async function listOwnRestaurantReviews(user, query) {
  const restaurant = await getOwnRestaurantOrThrow(user);
  const filter = { restaurant: restaurant._id };

  const [items, total] = await Promise.all([
    Review.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate('order', 'orderNo')
      .lean(),
    Review.countDocuments(filter),
  ]);

  return {
    data: {
      summary: {
        ratingAvg: restaurant.ratingAvg,
        ratingCount: restaurant.ratingCount,
      },
      items: items.map((review) => serializeReview(review)),
    },
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function replyToReview(user, reviewId, reply) {
  objectIdOr404(reviewId, 'REVIEW_NOT_FOUND', 'Review not found.');
  const restaurant = await getOwnRestaurantOrThrow(user);

  const review = await Review.findOne({ _id: reviewId, restaurant: restaurant._id });
  if (!review) throw new ApiError(404, 'REVIEW_NOT_FOUND', 'Review not found.');

  review.restaurantReply = sanitizePlainText(reply, 300);
  review.restaurantReplyAt = new Date();
  await review.save();
  return serializeReview(review);
}

// ---- Admin moderation ----

export async function adminListReviews(query) {
  const filter = {};
  if (query.restaurant) filter.restaurant = query.restaurant;
  if (query.rating) filter.restaurantRating = query.rating;
  if (query.hidden !== undefined) filter.isHidden = query.hidden;

  const [items, total] = await Promise.all([
    Review.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate('customer', 'name phone')
      .populate('restaurant', 'name')
      .populate('order', 'orderNo')
      .lean(),
    Review.countDocuments(filter),
  ]);

  return {
    data: items.map((review) => serializeReview(review, { forAdmin: true })),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function setReviewHidden(reviewId, hidden, adminId) {
  objectIdOr404(reviewId, 'REVIEW_NOT_FOUND', 'Review not found.');

  const result = await transaction(async () => {
    const updated = await Review.findOneAndUpdate(
      { _id: reviewId, isHidden: !hidden },
      {
        $set: {
          isHidden: hidden,
          hiddenAt: hidden ? new Date() : null,
          hiddenBy: hidden ? adminId : null,
        },
      },
      { new: true }
    );

    if (!updated) {
      const existing = await Review.findById(reviewId).lean();
      if (!existing) throw new ApiError(404, 'REVIEW_NOT_FOUND', 'Review not found.');
      return { review: existing, changed: false };
    }

    await applyReviewRatings(updated, hidden ? -1 : 1);
    return { review: updated, changed: true };
  });

  return {
    data: serializeReview(result.review, { forAdmin: true }),
    details: { hidden, changed: result.changed },
  };
}
