import { asyncHandler } from '../../utils/asyncHandler.js';
import { getCartView, addItem, updateItem, removeItem, clearCart } from './service.js';

export const getCart = asyncHandler(async (req, res) => {
  const data = await getCartView(req.user);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const addCartItem = asyncHandler(async (req, res) => {
  const data = await addItem(req.user, req.body);
  res.status(201).json({ success: true, data, error: null, meta: null });
});

export const patchCartItem = asyncHandler(async (req, res) => {
  const data = await updateItem(req.user, req.params.cartItemId, req.body);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const deleteCartItem = asyncHandler(async (req, res) => {
  const data = await removeItem(req.user, req.params.cartItemId);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const purgeCart = asyncHandler(async (req, res) => {
  const data = await clearCart(req.user);
  res.status(200).json({ success: true, data, error: null, meta: null });
});
