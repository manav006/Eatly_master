import crypto from 'node:crypto';
import { env } from '../config/env.js';

export function generateOtp() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}

export function hashOtp(phone, otp) {
  return crypto.createHmac('sha256', env.jwtSecret).update(`${phone}:${otp}`).digest('hex');
}

export function otpMatches(phone, otp, expectedHash) {
  const candidate = Buffer.from(hashOtp(phone, otp), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}
