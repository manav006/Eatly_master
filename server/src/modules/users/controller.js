import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  getProfile,
  updateProfile,
  listAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
} from './service.js';

export const getMe = asyncHandler(async (req, res) => {
  const data = getProfile(req.user);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const updateMe = asyncHandler(async (req, res) => {
  const data = await updateProfile(req.user, req.body);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const getAddresses = asyncHandler(async (req, res) => {
  const data = listAddresses(req.user);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const createAddress = asyncHandler(async (req, res) => {
  const data = await addAddress(req.user, req.body);
  res.status(201).json({ success: true, data, error: null, meta: null });
});

export const patchAddress = asyncHandler(async (req, res) => {
  const data = await updateAddress(req.user, req.params.addressId, req.body);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const removeAddress = asyncHandler(async (req, res) => {
  const data = await deleteAddress(req.user, req.params.addressId);
  res.status(200).json({ success: true, data, error: null, meta: null });
});
