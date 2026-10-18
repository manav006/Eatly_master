import { z } from 'zod';

export const validateCouponSchema = z.object({
  code: z.string().trim().min(3, 'code is too short').max(40),
});
