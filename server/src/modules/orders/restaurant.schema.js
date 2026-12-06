import { z } from 'zod';
import { ORDER_STATUS } from '../../config/constants.js';
import { idSchema } from './schema.js';

export const restaurantOrderParamsSchema = z.object({
  orderId: idSchema,
});

export const restaurantOrdersQuerySchema = z
  .object({
    status: z.enum(Object.values(ORDER_STATUS)).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  })
  .refine((data) => !data.from || !data.to || data.from <= data.to, {
    message: 'from must be before to',
  });

export const acceptOrderSchema = z.object({
  prepTimeMin: z.coerce.number().int().min(1).max(120),
});

export const rejectOrderSchema = z.object({
  reason: z.string().trim().min(2, 'Tell the customer why').max(200),
});
