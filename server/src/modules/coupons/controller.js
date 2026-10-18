import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { Cart } from '../cart/model.js';
import { resolveCartItems, requireUsableCart } from '../orders/pricing.js';
import { validateCouponForCart, serializeCoupon } from './service.js';

export const validateCoupon = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id }).lean();
  if (!cart || cart.items.length === 0) {
    throw new ApiError(400, 'CART_EMPTY', 'Add items to your cart before applying a coupon.');
  }

  const lines = requireUsableCart(await resolveCartItems(cart));
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);

  const { coupon, discount } = await validateCouponForCart(
    req.user,
    req.body.code,
    cart.restaurant,
    subtotal
  );

  res.status(200).json({
    success: true,
    data: serializeCoupon(coupon, discount),
    error: null,
    meta: null,
  });
});
