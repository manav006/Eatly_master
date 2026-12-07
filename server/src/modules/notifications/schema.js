import { z } from 'zod';

export const notificationsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    unread: z
      .enum(['true', 'false', '1', '0'])
      .transform((value) => value === 'true' || value === '1')
      .optional(),
  })
  .strict();

export const notificationParamsSchema = z
  .object({ id: z.string().regex(/^[a-f\d]{24}$/i, 'Expected a MongoDB ID') })
  .strict();
