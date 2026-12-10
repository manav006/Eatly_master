import {
  env,
  isProduction,
  isDemoMode,
  currentPhoneOtpMode,
  currentEmailOtpMode,
  fixedOtpValue,
  currentSuperAdminEmail,
  currentSuperAdminPhone,
  adminAuthAcceptable,
} from '../../config/env.js';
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
import { publicUser } from '../users/service.js';
import { AdminInvite } from '../admin/team.model.js';
import { sendOtpSms } from './sms.service.js';
import { sendOtpEmail } from '../../services/mail.service.js';

const HOUR_MS = 60 * 60 * 1000;

// Read at call time (mainly so tests can switch modes without re-importing).
export { currentPhoneOtpMode, currentEmailOtpMode };

export function identifierFrom({ phone, email } = {}) {
  if (phone) return { kind: 'phone', value: phone, key: `phone:${phone}` };
  if (email) return { kind: 'email', value: email, key: `email:${email}` };
  throw new ApiError(400, 'IDENTIFIER_REQUIRED', 'Send a phone number or an email address.');
}

// Dual login: phone and email modes are independent settings. A disabled
// mode is rejected here; enabled modes map to the stored OTP channel.
function channelFor(kind) {
  if (kind === 'email') {
    if (currentEmailOtpMode() !== 'smtp') {
      throw new ApiError(
        400,
        'EMAIL_LOGIN_NOT_ENABLED',
        'Email login is not enabled on this server. Please use your phone number.'
      );
    }
    return 'email';
  }
  const phoneMode = currentPhoneOtpMode();
  if (phoneMode === 'off') {
    throw new ApiError(
      400,
      'PHONE_LOGIN_NOT_ENABLED',
      'Phone login is not enabled on this server. Please use your email address.'
    );
  }
  return phoneMode; // 'fixed' | 'sms'
}

function fixedOtp() {
  return fixedOtpValue();
}

// In production only the public demo fixed code may be shown to the client.
// The email OTP is never returned: it is delivered by email only.
function showDevOtp(channel) {
  if (channel === 'email') return false;
  return !isProduction || (isDemoMode() && channel === 'fixed');
}

export async function recordOtpRequest(
  identifier,
  ip,
  {
    identifierLimit = env.otpPhoneHourlyLimit,
    ipLimit = env.otpIpHourlyLimit,
    cooldownMs = (Number(env.otpResendCooldownSec) || 60) * 1000,
    channel = 'fixed',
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

  await OtpRequest.create({ identifier, ip: ip || '', channel });
}

// Store a fresh hashed OTP for an identifier and deliver it per channel.
// The fixed channel sends nothing (dev/demo visitors use the known code).
async function issueOtp({ key, value, channel }) {
  const otp = channel === 'fixed' ? fixedOtp() : generateOtp();

  await Otp.deleteMany({ identifier: key });
  await Otp.create({
    identifier: key,
    channel,
    otpHash: hashOtp(key, otp),
    attempts: 0,
    expiresAt: new Date(Date.now() + env.otpTtlMinutes * 60 * 1000),
  });

  if (channel === 'email') await sendOtpEmail(value, otp);
  else if (channel === 'sms') await sendOtpSms(value, otp);

  return otp;
}

function otpRequestOptions(kind, channel) {
  return {
    identifierLimit:
      kind === 'email' ? env.otpEmailHourlyLimit : env.otpPhoneHourlyLimit,
    ipLimit: env.otpIpHourlyLimit,
    cooldownMs: (Number(env.otpResendCooldownSec) || 60) * 1000,
    channel,
  };
}

// Check an OTP against the stored record (expiry + attempts + hash). On
// success the records for the identifier are deleted.
async function checkOtp(key, otp) {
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
  return record;
}

export async function requestOtp(input, ip = '') {
  const { kind, value, key } = identifierFrom(input);
  const channel = channelFor(kind);

  await recordOtpRequest(key, ip, otpRequestOptions(kind, channel));
  const otp = await issueOtp({ key, value, channel });

  return {
    ...(kind === 'phone' ? { phone: value } : { email: value }),
    channel,
    expiresInSeconds: env.otpTtlMinutes * 60,
    ...(showDevOtp(channel) ? { devOtp: otp } : {}),
  };
}

export function authMethodForChannel(channel) {
  if (channel === 'email') return 'email_otp';
  if (channel === 'sms') return 'sms_otp';
  return 'fixed_otp';
}

// Server-side admin grants, applied only after a successful OTP verification
// whose authMethod is acceptable for admin sessions: the configured super
// admin identity, or a pending email invite (consumed exactly once).
async function applyAdminAccess(user, { kind, value, channel }) {
  const authMethod = authMethodForChannel(channel);
  if (!adminAuthAcceptable(authMethod)) return;

  const superEmail = currentSuperAdminEmail();
  const superPhone = currentSuperAdminPhone();
  let changed = false;

  if (kind === 'email' && superEmail && value.toLowerCase() === superEmail) {
    if (user.role !== 'admin' || !user.isSuperAdmin) {
      user.role = 'admin';
      user.isSuperAdmin = true;
      changed = true;
    }
  } else if (kind === 'phone' && superPhone && value === superPhone) {
    if (user.role !== 'admin' || !user.isSuperAdmin) {
      user.role = 'admin';
      user.isSuperAdmin = true;
      changed = true;
    }
  } else if (kind === 'email') {
    const invite = await AdminInvite.findOne({
      email: value.toLowerCase(),
      usedAt: null,
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });
    if (invite && user.role !== 'admin') {
      user.role = 'admin';
      invite.usedAt = new Date();
      await invite.save();
      changed = true;
    }
  }

  if (changed) await user.save();
}

export async function verifyOtp({ phone, email, otp, name }) {
  const { kind, value, key } = identifierFrom({ phone, email });
  const record = await checkOtp(key, otp);
  const authMethod = authMethodForChannel(record.channel);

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

  await applyAdminAccess(user, { kind, value, channel: record.channel });
  const session = await issueSession(user, authMethod);
  return { user: await publicUser(user), isNewUser, authMethod, ...session };
}

// --- Add a login identifier to an existing account (profile page) --------
// The identifier is only saved after its OTP is verified, and it must be
// unique across users. The same OTP checks/limits as login apply.

export async function requestIdentifierOtp(input, ip = '') {
  const { kind, value, key } = identifierFrom(input);
  const channel = channelFor(kind);
  await recordOtpRequest(key, ip, otpRequestOptions(kind, channel));
  const otp = await issueOtp({ key, value, channel });
  return {
    ...(kind === 'phone' ? { phone: value } : { email: value }),
    channel,
    expiresInSeconds: env.otpTtlMinutes * 60,
    ...(showDevOtp(channel) ? { devOtp: otp } : {}),
  };
}

export async function verifyIdentifierOtp(user, input) {
  const { kind, value, key } = identifierFrom(input);
  const record = await checkOtp(key, input.otp);

  const taken = await User.exists({ [kind]: value, _id: { $ne: user._id } });
  if (taken) {
    throw new ApiError(
      409,
      kind === 'phone' ? 'PHONE_IN_USE' : 'EMAIL_IN_USE',
      kind === 'phone'
        ? 'That phone number is already used by another account.'
        : 'That email is already used by another account.'
    );
  }

  user[kind] = value;
  await user.save();
  // A verified super-admin/invited identifier grants admin right away too.
  await applyAdminAccess(user, { kind, value, channel: record.channel });
  return user;
}

// One-click demo accounts (see seed/seed.js DEMO_USERS). DEMO_MODE only:
// anyone who can reach a demo deployment can log in as these throwaway
// plain-customer accounts (with restaurant/rider capabilities attached),
// so this must never be enabled with real data. There is no admin persona.
export const DEMO_PERSONA_EMAILS = {
  customer: 'customer@demo.eatly.test',
  'restaurant-owner': 'owner@demo.eatly.test',
  rider: 'rider@demo.eatly.test',
};
// Backwards-compatible name for older imports/tests.
export const DEMO_EMAILS = DEMO_PERSONA_EMAILS;

export async function demoLogin(persona) {
  if (!isDemoMode()) {
    throw new ApiError(404, 'DEMO_NOT_ENABLED', 'Demo login is not available on this server.');
  }
  const email = DEMO_PERSONA_EMAILS[persona];
  const user = await User.findOne({ email });
  if (!user) {
    throw new ApiError(
      404,
      'DEMO_USER_NOT_FOUND',
      'Demo account not found. Run npm run seed on this server first.'
    );
  }
  if (!user.isActive) {
    throw new ApiError(403, 'ACCOUNT_BLOCKED', 'This account has been blocked. Please contact support.');
  }
  if (user.role === 'admin') {
    // Demo login must never create an admin session.
    throw new ApiError(403, 'DEMO_NOT_ADMIN', 'Demo login cannot be used for admin accounts.');
  }
  const authMethod = 'fixed_otp';
  const session = await issueSession(user, authMethod);
  return { user: await publicUser(user), isNewUser: false, authMethod, ...session };
}

async function issueSession(user, authMethod = 'fixed_otp', device = 'web') {
  const accessToken = signAccessToken(user, { authMethod });
  const refreshToken = generateRefreshToken();

  await RefreshToken.create({
    user: user._id,
    tokenHash: hashToken(refreshToken),
    authMethod,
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
  const authMethod = record.authMethod || 'fixed_otp';
  const session = await issueSession(user, authMethod, record.device);
  return { user: await publicUser(user), authMethod, ...session };
}

export async function getAuthMe(user) {
  return publicUser(user);
}

export async function revokeRefresh(refreshToken) {
  if (!refreshToken) return { revoked: false };
  const result = await RefreshToken.deleteOne({ tokenHash: hashToken(refreshToken) });
  return { revoked: result.deletedCount > 0 };
}
