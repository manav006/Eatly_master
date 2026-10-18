import { z } from 'zod';
import { normalizePhone } from '../../utils/phone.js';

const phoneSchema = z
  .string()
  .trim()
  .regex(/^(\+?91)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
  .transform(normalizePhone);

export const requestOtpSchema = z.object({
  phone: phoneSchema,
});

export const verifyOtpSchema = z.object({
  phone: phoneSchema,
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits'),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60).optional(),
});

export const refreshSchema = z.object({
  refreshToken: z.string().trim().min(20, 'refreshToken is required'),
});

export const logoutSchema = z.object({
  refreshToken: z.string().trim().min(20).optional(),
});
