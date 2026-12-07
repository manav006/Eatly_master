import { z } from 'zod';
import { ORDER_STATUS } from '../../config/constants.js';

export const idSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'must be a valid id');

export const orderParamsSchema = z.object({
  orderId: idSchema,
});

export const quoteSchema = z.object({
  addressId: idSchema,
  couponCode: z.string().trim().max(40).nullish(),
});

export const createOrderSchema = z.object({
  addressId: idSchema,
  couponCode: z.string().trim().max(40).nullish(),
  instructions: z.string().trim().max(300).default(''),
});

export const listOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.enum(Object.values(ORDER_STATUS)).optional(),
});

export const cancelOrderSchema = z.object({
  reason: z.string().trim().max(200).default(''),
});

export const reorderSchema = z
  .object({
    replace: z.boolean().optional().default(false),
  })
  .strict();
