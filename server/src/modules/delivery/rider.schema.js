import { z } from 'zod';
import { DELIVERY_STATUS, RIDER_KYC_DOCUMENT_TYPES, VEHICLE_TYPES } from '../../config/constants.js';

const idSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'must be a valid id');

export const riderIdParamsSchema = z.object({
  deliveryId: idSchema,
});

export const bankSchema = z.object({
  holderName: z.string().trim().min(2).max(80),
  accountNo: z.string().trim().min(6).max(30),
  ifsc: z.string().trim().min(4).max(20),
  upiId: z.string().trim().max(60).optional(),
});

export const registerRiderSchema = z.object({
  vehicleType: z.enum(VEHICLE_TYPES),
  vehicleNo: z.string().trim().min(3, 'Enter your vehicle number').max(20),
  licenseNo: z.string().trim().min(3, 'Enter your licence number').max(30),
  bank: bankSchema.optional(),
});

export const kycSchema = z.object({
  documents: z
    .array(
      z.object({
        type: z.enum(RIDER_KYC_DOCUMENT_TYPES),
        number: z.string().trim().max(60).optional(),
        publicId: z.string().trim().min(1),
        format: z.string().trim().min(1),
      })
    )
    .min(1, 'Upload at least one document'),
  bank: bankSchema.optional(),
});

export const riderStatusSchema = z.object({
  isOnline: z.boolean(),
});

export const riderLocationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  heading: z.number().min(0).max(360).optional(),
});

export const listDeliveriesQuerySchema = z.object({
  status: z.enum(Object.values(DELIVERY_STATUS)).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const deliveredSchema = z.object({
  otp: z.string().regex(/^\d{4}$/, 'Enter the 4-digit OTP from the customer'),
});
