import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Expected a MongoDB ID');
const page = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
};

export const orderReviewParamsSchema = z.object({ orderId: objectId }).strict();

export const createReviewSchema = z
  .object({
    restaurantRating: z.number().int().min(1).max(5),
    riderRating: z.number().int().min(1).max(5).optional(),
    comment: z.string().max(500).optional(),
  })
  .strict();

export const restaurantReviewsQuerySchema = z.object(page).strict();

export const restaurantReviewsParamsSchema = z.object({ restaurantId: objectId }).strict();

export const reviewParamsSchema = z.object({ id: objectId }).strict();

export const replyToReviewSchema = z
  .object({ reply: z.string().trim().min(1, 'Write a reply first').max(300) })
  .strict();

export const adminReviewsQuerySchema = z
  .object({
    ...page,
    restaurant: objectId.optional(),
    rating: z.coerce.number().int().min(1).max(5).optional(),
    hidden: z
      .enum(['true', 'false', '1', '0'])
      .transform((value) => value === 'true' || value === '1')
      .optional(),
  })
  .strict();
