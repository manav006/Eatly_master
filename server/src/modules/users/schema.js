import { z } from 'zod';
import { normalizePhone } from '../../utils/phone.js';

const phoneSchema = z
  .string()
  .trim()
  .regex(/^(\+?91)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
  .transform(normalizePhone);

export const updateMeSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60).optional(),
    email: z.union([z.string().trim().email('Enter a valid email'), z.literal('')]).optional(),
    phone: phoneSchema.optional(),
    avatarUrl: z.union([z.string().trim().url('Enter a valid URL'), z.literal('')]).optional(),
    fcmToken: z.string().trim().min(10, 'Invalid device token').optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update',
  });

const locationSchema = z.object({
  type: z.literal('Point').optional(),
  coordinates: z.tuple([
    z.number().min(-180).max(180),
    z.number().min(-90).max(90),
  ]),
});

export const addressSchema = z.object({
  label: z.string().trim().min(1).max(20).optional(),
  line1: z.string().trim().min(2, 'Address line 1 is required').max(120),
  line2: z.string().trim().max(120).optional(),
  landmark: z.string().trim().max(120).optional(),
  city: z.string().trim().min(2, 'City is required').max(60),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Pincode must be 6 digits'),
  location: locationSchema,
  isDefault: z.boolean().optional(),
});

export const updateAddressSchema = addressSchema.partial();

export const acceptTermsSchema = z
  .object({ version: z.string().trim().min(1).max(30) })
  .strict();

export const deleteRequestSchema = z
  .object({ reason: z.string().trim().max(300).optional().default('') })
  .strict();
