import { ApiError } from '../../utils/ApiError.js';
import { literalSearch } from './filters.js';
import { Coupon } from '../coupons/model.js';
import { Order } from '../orders/model.js';
import { Restaurant } from '../restaurants/model.js';

function serializeCoupon(coupon, usedCount = 0) {
  return {
    id: coupon._id,
    code: coupon.code,
    type: coupon.type,
    value: coupon.value,
    maxDiscount: coupon.maxDiscount ?? null,
    minOrder: coupon.minOrder,
    validFrom: coupon.validFrom,
    validTo: coupon.validTo,
    usageLimit: coupon.usageLimit,
    perUserLimit: coupon.perUserLimit,
    restaurant: coupon.restaurant ? String(coupon.restaurant) : null,
    isActive: coupon.isActive,
    usedCount,
    createdAt: coupon.createdAt,
    updatedAt: coupon.updatedAt,
  };
}

async function usageFor(couponIds) {
  if (!couponIds.length) return new Map();
  const rows = await Order.aggregate([
    { $match: { coupon: { $in: couponIds } } },
    { $group: { _id: '$coupon', count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.count]));
}

async function assertRestaurantExists(restaurantId) {
  if (!restaurantId) return;
  const exists = await Restaurant.exists({ _id: restaurantId });
  if (!exists) throw new ApiError(404, 'RESTAURANT_NOT_FOUND', 'That restaurant does not exist.');
}

async function findCouponOrThrow(id) {
  const coupon = await Coupon.findById(id);
  if (!coupon) throw new ApiError(404, 'COUPON_NOT_FOUND', 'That coupon does not exist.');
  return coupon;
}

function duplicateCode(error) {
  if (error?.code === 11000) {
    return new ApiError(409, 'COUPON_EXISTS', 'A coupon with that code already exists.');
  }
  return error;
}

export async function listCoupons({ page, limit, q, active, restaurant }) {
  const filter = {};
  if (q) filter.code = literalSearch(q);
  if (active !== undefined) filter.isActive = active;
  if (restaurant) filter.restaurant = restaurant;

  const [items, total] = await Promise.all([
    Coupon.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Coupon.countDocuments(filter),
  ]);
  const usage = await usageFor(items.map((item) => item._id));

  return {
    data: items.map((item) => serializeCoupon(item, usage.get(String(item._id)) || 0)),
    meta: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  };
}

export async function getCoupon(id) {
  const coupon = await findCouponOrThrow(id);
  const usage = await usageFor([coupon._id]);
  return { data: serializeCoupon(coupon, usage.get(String(coupon._id)) || 0) };
}

export async function createCoupon(payload) {
  await assertRestaurantExists(payload.restaurant);
  try {
    const coupon = await Coupon.create(payload);
    return { data: serializeCoupon(coupon, 0), targetId: String(coupon._id) };
  } catch (error) {
    throw duplicateCode(error);
  }
}

export async function updateCoupon(id, patch) {
  const coupon = await findCouponOrThrow(id);
  await assertRestaurantExists(patch.restaurant);
  const oldValues = serializeCoupon(coupon, 0);
  Object.assign(coupon, patch);
  try {
    await coupon.save();
  } catch (error) {
    throw duplicateCode(error);
  }
  const usage = await usageFor([coupon._id]);
  return {
    data: serializeCoupon(coupon, usage.get(String(coupon._id)) || 0),
    details: { oldValues, newValues: patch },
  };
}

// A used coupon is deactivated (kept for order history), never deleted.
export async function deleteCoupon(id) {
  const coupon = await findCouponOrThrow(id);
  const used = await Order.countDocuments({ coupon: coupon._id });
  if (used > 0) {
    coupon.isActive = false;
    await coupon.save();
    return { data: { deactivated: true, coupon: serializeCoupon(coupon, used) } };
  }
  await coupon.deleteOne();
  return { data: { deactivated: false, deleted: true } };
}
