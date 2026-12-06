import { z } from 'zod';
import { RESTAURANT_STATUS, RIDER_KYC_STATUS, DEFAULT_COMMISSION_PCT } from '../../config/constants.js';

export const listRestaurantsQuerySchema = z.object({
  status: z.enum(Object.values(RESTAURANT_STATUS)).optional(),
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const approveRestaurantSchema = z.object({
  commissionPct: z.coerce.number().min(0).max(100).default(DEFAULT_COMMISSION_PCT),
});

export const rejectRestaurantSchema = z.object({
  reason: z.string().trim().min(3, 'Please give a reason').max(300),
});

export const listRidersQuerySchema = z.object({
  status: z.enum(Object.values(RIDER_KYC_STATUS)).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const rejectRiderSchema = z.object({
  reason: z.string().trim().min(3, 'Please give a reason').max(300),
});
