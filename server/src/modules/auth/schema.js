import { z } from 'zod';
import { normalizePhone } from '../../utils/phone.js';

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^(\+?91)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
  .transform(normalizePhone);

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email address')
  .max(200);

const identifier = {
  phone: phoneSchema.optional(),
  email: emailSchema.optional(),
};

// Exactly one identifier: { phone } OR { email }.
const exactlyOne = (schema) =>
  schema.refine((value) => Boolean(value.phone) !== Boolean(value.email), {
    message: 'Send exactly one of phone or email',
  });

export const requestOtpSchema = exactlyOne(z.object(identifier).strict());

export const verifyOtpSchema = exactlyOne(
  z
    .object({
      ...identifier,
      otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits'),
      name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60).optional(),
    })
    .strict()
);

// One-click demo login (DEMO_MODE only): pick a seeded demo account by role.
export const demoLoginSchema = z
  .object({
    role: z.enum(['customer', 'restaurant_owner', 'rider', 'admin']),
  })
  .strict();

export const refreshSchema = z.object({
  refreshToken: z.string().trim().min(20, 'refreshToken is required'),
});

export const logoutSchema = z.object({
  refreshToken: z.string().trim().min(20).optional(),
});
