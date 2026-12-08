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
import { sendOtpEmail } from '../../services/mail.service.js';

const HOUR_MS = 60 * 60 * 1000;

// Read at call time so tests can switch channels without re-importing.
export function currentOtpChannel() {
  return process.env.OTP_CHANNEL || env.otpChannel || 'fixed';
}

export function identifierFrom({ phone, email } = {}) {
  if (phone) return { kind: 'phone', value: phone, key: `phone:${phone}` };
  if (email) return { kind: 'email', value: email, key: `email:${email}` };
  throw new ApiError(400, 'IDENTIFIER_REQUIRED', 'Send a phone number or an email address.');
}

// Email codes need the email channel. Phone keeps working with sms/fixed.
function channelFor(kind) {
  const configured = currentOtpChannel();
  if (kind === 'email') {
    if (configured !== 'email') {
      throw new ApiError(
        400,
        'EMAIL_LOGIN_NOT_ENABLED',
        'Email login is not enabled on this server. Please use your phone number.'
      );
    }
    return 'email';
  }
  return configured === 'email' ? 'sms' : configured;
}

export async function recordOtpRequest(
  identifier,
  ip,
  {
    identifierLimit = env.otpPhoneHourlyLimit,
    ipLimit = env.otpIpHourlyLimit,
    cooldownMs = (Number(env.otpResendCooldownSec) || 60) * 1000,
  } = {}
) {
  const now = Date.now();

  // 60-second resend cooldown (checked first so the message is specific).
  if (cooldownMs > 0) {
    const last = await OtpRequest.findOne({ identifier }).sort({ createdAt: -1 }).lean();
    if (last) {
      const elapsed = now - new Date(last.createdAt).getTime();
      if (elapsed < cooldownMs) {
        const wait = Math.ceil((cooldownMs - elapsed) / 1000);
        throw new ApiError(
          429,
          'OTP_RESEND_COOLDOWN',
          `Please wait ${wait} seconds before asking for another code.`
        );
      }
    }
  }

  const since = new Date(now - HOUR_MS);
  const [identifierCount, ipCount] = await Promise.all([
    OtpRequest.countDocuments({ identifier, createdAt: { $gte: since } }),
    ip ? OtpRequest.countDocuments({ ip, createdAt: { $gte: since } }) : 0,
  ]);

  if (identifierCount >= identifierLimit) {
    throw new ApiError(
      429,
      'OTP_RATE_LIMITED',
      'Too many OTP requests for this account. Please try again in an hour.'
    );
  }
  if (ip && ipCount >= ipLimit) {
    throw new ApiError(
      429,
      'OTP_RATE_LIMITED',
      'Too many OTP requests from this network. Please try again later.'
    );
  }

  await OtpRequest.create({ identifier, ip: ip || '', channel: currentOtpChannel() });
}

export async function requestOtp(input, ip = '') {
  const { kind, value, key } = identifierFrom(input);
  const channel = channelFor(kind);

  await recordOtpRequest(key, ip, {
    identifierLimit:
      kind === 'email' ? env.otpEmailHourlyLimit : env.otpPhoneHourlyLimit,
    ipLimit: env.otpIpHourlyLimit,
    cooldownMs: (Number(env.otpResendCooldownSec) || 60) * 1000,
  });

  // Fixed OTP only exists for OTP_CHANNEL=fixed (development).
  const otp = channel === 'fixed' ? env.devFixedOtp : generateOtp();

  await Otp.deleteMany({ identifier: key });
  await Otp.create({
    identifier: key,
    channel,
    otpHash: hashOtp(key, otp),
    attempts: 0,
    expiresAt: new Date(Date.now() + env.otpTtlMinutes * 60 * 1000),
  });

  if (channel === 'email') await sendOtpEmail(value, otp);
  else await sendOtpSms(value, otp);

  return {
    ...(kind === 'phone' ? { phone: value } : { email: value }),
    channel,
    expiresInSeconds: env.otpTtlMinutes * 60,
    ...(isProduction ? {} : { devOtp: otp }),
  };
}

export async function verifyOtp({ phone, email, otp, name }) {
  const { kind, value, key } = identifierFrom({ phone, email });
  const record = await Otp.findOne({ identifier: key }).sort({ createdAt: -1 });

  if (!record) {
    throw new ApiError(400, 'OTP_NOT_FOUND', 'No OTP was requested for this account. Please request a new one.');
  }
  if (record.expiresAt.getTime() < Date.now()) {
    await Otp.deleteOne({ _id: record._id });
    throw new ApiError(400, 'OTP_EXPIRED', 'This OTP has expired. Please request a new one.');
  }
  if (record.attempts >= env.otpMaxAttempts) {
    await Otp.deleteOne({ _id: record._id });
    throw new ApiError(429, 'OTP_TOO_MANY_ATTEMPTS', 'Too many wrong attempts. Please request a new OTP.');
  }
  if (!otpMatches(key, otp, record.otpHash)) {
    record.attempts += 1;
    await record.save();
    throw new ApiError(400, 'INVALID_OTP', 'The OTP you entered is incorrect.');
  }

  await Otp.deleteMany({ identifier: key });

  const find = kind === 'phone' ? { phone: value } : { email: value };
  let user = await User.findOne(find);
  const isNewUser = !user;

  if (!user) {
    try {
      user = await User.create({
        ...find,
        name: name || '',
        role: 'customer',
      });
    } catch (error) {
      // Two verifies at the same moment: the unique index picks a winner.
      if (error?.code === 11000) user = await User.findOne(find);
      else throw error;
      if (!user) throw error;
    }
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
