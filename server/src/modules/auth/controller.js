import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  requestOtp,
  verifyOtp,
  demoLogin,
  rotateRefresh,
  revokeRefresh,
  getAuthMe,
} from './service.js';

export const requestOtpController = asyncHandler(async (req, res) => {
  const data = await requestOtp(req.body, req.ip);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const verifyOtpController = asyncHandler(async (req, res) => {
  const data = await verifyOtp(req.body);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const demoLoginController = asyncHandler(async (req, res) => {
  const data = await demoLogin(req.body.persona);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const meController = asyncHandler(async (req, res) => {
  const data = await getAuthMe(req.user);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const refreshController = asyncHandler(async (req, res) => {
  const data = await rotateRefresh(req.body.refreshToken);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const logoutController = asyncHandler(async (req, res) => {
  const data = await revokeRefresh(req.body.refreshToken);
  res.status(200).json({ success: true, data, error: null, meta: null });
});
