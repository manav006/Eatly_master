import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

// Access tokens carry only the user id and how the session was authenticated
// (fixed_otp | sms_otp | email_otp). Role/capabilities are always loaded
// fresh from the database by authenticate, never trusted from the token.
export function signAccessToken(user, { authMethod = 'fixed_otp' } = {}) {
  const userId = typeof user === 'string' ? user : user._id || user.id || user.sub;
  return jwt.sign({ sub: String(userId), authMethod }, env.jwtSecret, {
    expiresIn: env.accessTokenTtl,
  });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.jwtSecret);
}

export function generateRefreshToken() {
  return crypto.randomBytes(48).toString('hex');
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function refreshExpiryDate() {
  return new Date(Date.now() + env.refreshTokenTtlDays * 24 * 60 * 60 * 1000);
}
