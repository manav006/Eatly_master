import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  registerRider,
  submitKyc,
  getRiderMe,
  setOnlineStatus,
  updateRiderLocation,
  getCurrentOffer,
  acceptRiderOffer,
  declineRiderOffer,
  getActiveDelivery,
  listRiderDeliveries,
  markReachedRestaurant,
  markPickedUp,
  markDelivered,
  getRiderEarnings,
  serializeRiderProfile,
} from './rider.service.js';

export const postRegister = asyncHandler(async (req, res) => {
  const profile = await registerRider(req.user, req.body);
  res.status(201).json({
    success: true,
    data: { profile: serializeRiderProfile(profile, req.user), role: req.user.role },
    error: null,
    meta: null,
  });
});

export const postKyc = asyncHandler(async (req, res) => {
  const profile = await submitKyc(req.user, req.body);
  res.status(200).json({
    success: true,
    data: serializeRiderProfile(profile, req.user),
    error: null,
    meta: null,
  });
});

export const getMe = asyncHandler(async (req, res) => {
  const data = await getRiderMe(req.user);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const patchStatus = asyncHandler(async (req, res) => {
  const profile = await setOnlineStatus(req.user, req.body.isOnline);
  res.status(200).json({
    success: true,
    data: serializeRiderProfile(profile, req.user),
    error: null,
    meta: null,
  });
});

export const postLocation = asyncHandler(async (req, res) => {
  await updateRiderLocation(req.user, req.body);
  res.status(200).json({ success: true, data: { ok: true }, error: null, meta: null });
});

export const getOffers = asyncHandler(async (req, res) => {
  const data = await getCurrentOffer(req.user);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const postAcceptOffer = asyncHandler(async (req, res) => {
  const data = await acceptRiderOffer(req.user, req.params.deliveryId);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const postDeclineOffer = asyncHandler(async (req, res) => {
  const data = await declineRiderOffer(req.user, req.params.deliveryId);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const getActive = asyncHandler(async (req, res) => {
  const data = await getActiveDelivery(req.user);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const getDeliveries = asyncHandler(async (req, res) => {
  const { items, meta } = await listRiderDeliveries(req.user, req.query);
  res.status(200).json({ success: true, data: items, error: null, meta });
});

export const postReached = asyncHandler(async (req, res) => {
  const data = await markReachedRestaurant(req.user, req.params.deliveryId);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const postPickedUp = asyncHandler(async (req, res) => {
  const data = await markPickedUp(req.user, req.params.deliveryId);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const postDelivered = asyncHandler(async (req, res) => {
  const data = await markDelivered(req.user, req.params.deliveryId, req.body);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const getEarnings = asyncHandler(async (req, res) => {
  const data = await getRiderEarnings(req.user);
  res.status(200).json({ success: true, data, error: null, meta: null });
});
