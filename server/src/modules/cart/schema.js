import { z } from 'zod';

export const idSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'must be a valid id');

export const addItemSchema = z.object({
  restaurantId: idSchema,
  menuItemId: idSchema,
  variantId: idSchema.nullish(),
  addons: z.array(idSchema).max(30).default([]),
  quantity: z.coerce.number().int().min(1).max(20).default(1),
  note: z.string().trim().max(120).default(''),
});

export const updateCartItemSchema = z.object({
  quantity: z.coerce.number().int().min(1).max(20),
});

export const cartItemParamsSchema = z.object({
  cartItemId: idSchema,
});
