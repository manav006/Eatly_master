import { Coupon } from './model.js';
import { Order } from '../orders/model.js';
import { ApiError } from '../../utils/ApiError.js';

export function computeDiscount(coupon, subtotal) {
  let discount;
  if (coupon.type === 'percent') {
    discount = Math.round((subtotal * coupon.value) / 100);
    if (coupon.maxDiscount != null) discount = Math.min(discount, coupon.maxDiscount);
  } else {
    discount = coupon.value;
  }
  return Math.min(discount, subtotal);
}

export async function validateCouponForCart(user, codeInput, restaurantId, subtotal) {
  const code = String(codeInput || '').trim().toUpperCase();
  if (!code) throw new ApiError(400, 'COUPON_CODE_REQUIRED', 'Enter a coupon code.');

  const coupon = await Coupon.findOne({ code }).lean();
  if (!coupon) throw new ApiError(404, 'COUPON_NOT_FOUND', `Coupon ${code} does not exist.`);
  if (!coupon.isActive) throw new ApiError(400, 'COUPON_INACTIVE', `Coupon ${code} is not active.`);

  const now = new Date();
  if (coupon.validFrom && now < coupon.validFrom) {
    throw new ApiError(400, 'COUPON_NOT_STARTED', `Coupon ${code} is not active yet.`);
  }
  if (coupon.validTo && now > coupon.validTo) {
    throw new ApiError(400, 'COUPON_EXPIRED', `Coupon ${code} has expired.`);
  }
  if (subtotal < coupon.minOrder) {
    const shortfall = coupon.minOrder - subtotal;
    throw new ApiError(
      400,
      'COUPON_MIN_ORDER',
      `Add ${Math.round(shortfall / 100)} more to use ${code} (min order Rs ${Math.round(coupon.minOrder / 100)}).`
    );
  }
  if (coupon.restaurant && String(coupon.restaurant) !== String(restaurantId)) {
    throw new ApiError(400, 'COUPON_RESTAURANT', `Coupon ${code} works only at that restaurant.`);
  }
  if (coupon.usageLimit > 0) {
    const used = await Order.countDocuments({ coupon: coupon._id });
    if (used >= coupon.usageLimit) {
      throw new ApiError(400, 'COUPON_USAGE_LIMIT', `Coupon ${code} has been fully used.`);
    }
  }
  if (coupon.perUserLimit > 0) {
    const used = await Order.countDocuments({ coupon: coupon._id, customer: user._id });
    if (used >= coupon.perUserLimit) {
      throw new ApiError(400, 'COUPON_USER_LIMIT', `You have already used ${code} the maximum times.`);
    }
  }

  const discount = computeDiscount(coupon, subtotal);
  if (discount <= 0) {
    throw new ApiError(400, 'COUPON_MIN_ORDER', `Coupon ${code} does not apply to this cart.`);
  }

  return { coupon, discount };
}

export function serializeCoupon(coupon, discount) {
  return {
    code: coupon.code,
    type: coupon.type,
    value: coupon.value,
    maxDiscount: coupon.maxDiscount,
    minOrder: coupon.minOrder,
    restaurant: coupon.restaurant ? String(coupon.restaurant) : null,
    discount,
  };
}
