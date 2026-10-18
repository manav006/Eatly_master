import { z } from 'zod';

const latField = z.coerce.number().min(-90, 'lat must be between -90 and 90').max(90);
const lngField = z.coerce.number().min(-180, 'lng must be between -180 and 180').max(180);

const boolish = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1')
  .optional();

const optionalPair = z
  .object({
    lat: latField.optional(),
    lng: lngField.optional(),
  })
  .refine((data) => (data.lat === undefined) === (data.lng === undefined), {
    message: 'Provide both lat and lng, or neither',
  });

export const restaurantListQuerySchema = z.object({
  lat: latField,
  lng: lngField,
  q: z.string().trim().max(100).optional(),
  cuisine: z.string().trim().max(50).optional(),
  veg: boolish,
  rating: z.coerce.number().min(0).max(5).optional(),
  sort: z.enum(['relevance', 'rating', 'time', 'cost']).default('relevance'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const restaurantDetailQuerySchema = optionalPair;

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1, 'q is required').max(100),
  lat: latField,
  lng: lngField,
  type: z.enum(['all', 'restaurants', 'dishes']).default('all'),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});

export const homeQuerySchema = z.object({
  lat: latField,
  lng: lngField,
});
