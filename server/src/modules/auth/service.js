import { env, isProduction } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';
import { generateOtp, hashOtp, otpMatches } from '../../utils/otp.js';
import {
  generateRefreshToken,
  hashToken,
  refreshExpiryDate,
  signAccessToken,
} from '../../utils/token.js';
import { Otp, OtpRequest, RefreshToken } from './model.js';
import { User } from '../users/model.js';
import { sendOtpSms } from './sms.service.js';

const HOUR_MS = 60 * 60 * 1000;

async function issueSession(user, device = 'web') {
  const accessToken = signAccessToken(user);
  const refreshToken = generateRefreshToken();

  await RefreshToken.create({
    user: user._id,
    tokenHash: hashToken(refreshToken),
    device,
    expiresAt: refreshExpiryDate(),
  });

  return { accessToken, refreshToken };
}

export async function recordOtpRequest(
  phone,
  ip,
  { phoneLimit = env.otpPhoneHourlyLimit, ipLimit = env.otpIpHourlyLimit } = {}
) {
  const since = new Date(Date.now() - HOUR_MS);
  const [phoneCount, ipCount] = await Promise.all([
    OtpRequest.countDocuments({ phone, createdAt: { $gte: since } }),
    ip ? OtpRequest.countDocuments({ ip, createdAt: { $gte: since } }) : 0,
  ]);

  if (phoneCount >= phoneLimit) {
    throw new ApiError(
      429,
      'OTP_RATE_LIMITED',
      'Too many OTP requests for this number. Please try again in an hour.'
    );
  }
  if (ip && ipCount >= ipLimit) {
    throw new ApiError(
      429,
      'OTP_RATE_LIMITED',
      'Too many OTP requests from this network. Please try again later.'
    );
  }

  await OtpRequest.create({ phone, ip: ip || '' });
}

export async function requestOtp(phone, ip = '') {
  await recordOtpRequest(phone, ip);

  const otp = isProduction ? generateOtp() : env.devFixedOtp;

  await Otp.deleteMany({ phone });
  await Otp.create({
    phone,
    otpHash: hashOtp(phone, otp),
    attempts: 0,
    expiresAt: new Date(Date.now() + env.otpTtlMinutes * 60 * 1000),
  });

  await sendOtpSms(phone, otp);

  return {
    phone,
    expiresInSeconds: env.otpTtlMinutes * 60,
    ...(isProduction ? {} : { devOtp: otp }),
  };
}

export async function verifyOtp({ phone, otp, name }) {
  const record = await Otp.findOne({ phone }).sort({ createdAt: -1 });

  if (!record) {
    throw new ApiError(400, 'OTP_NOT_FOUND', 'No OTP was requested for this number. Please request a new one.');
  }
  if (record.expiresAt.getTime() < Date.now()) {
    await Otp.deleteOne({ _id: record._id });
    throw new ApiError(400, 'OTP_EXPIRED', 'This OTP has expired. Please request a new one.');
  }
  if (record.attempts >= env.otpMaxAttempts) {
    await Otp.deleteOne({ _id: record._id });
    throw new ApiError(429, 'OTP_TOO_MANY_ATTEMPTS', 'Too many wrong attempts. Please request a new OTP.');
  }
  if (!otpMatches(phone, otp, record.otpHash)) {
    record.attempts += 1;
    await record.save();
    throw new ApiError(400, 'INVALID_OTP', 'The OTP you entered is incorrect.');
  }

  await Otp.deleteMany({ phone });

  let user = await User.findOne({ phone });
  const isNewUser = !user;

  if (!user) {
    user = await User.create({ phone, name: name || '', role: 'customer' });
  } else if (name && !user.name) {
    user.name = name;
    await user.save();
  }

  if (!user.isActive) {
    throw new ApiError(403, 'ACCOUNT_BLOCKED', 'This account has been blocked. Please contact support.');
  }

  const session = await issueSession(user);
  return { user, isNewUser, ...session };
}

export async function rotateRefresh(refreshToken) {
  const record = await RefreshToken.findOne({ tokenHash: hashToken(refreshToken) });

  if (!record || record.expiresAt.getTime() < Date.now()) {
    if (record) await RefreshToken.deleteOne({ _id: record._id });
    throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Your session has expired. Please log in again.');
  }

  const user = await User.findById(record.user);
  if (!user || !user.isActive) {
    await RefreshToken.deleteOne({ _id: record._id });
    throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Your session has expired. Please log in again.');
  }

  await RefreshToken.deleteOne({ _id: record._id });
  const session = await issueSession(user, record.device);
  return { user, ...session };
}

export async function revokeRefresh(refreshToken) {
  if (!refreshToken) return { revoked: false };
  const result = await RefreshToken.deleteOne({ tokenHash: hashToken(refreshToken) });
  return { revoked: result.deletedCount > 0 };
}
