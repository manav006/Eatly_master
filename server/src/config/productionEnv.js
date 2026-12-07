import { z } from 'zod';

const notLocalhost = (value) => {
  try {
    const hostname = new URL(value).hostname;
    return !['localhost', '127.0.0.1', '0.0.0.0', '::1'].includes(hostname);
  } catch {
    return false;
  }
};

// In production every value must be real: no dev fallbacks, no fixed OTP.
const productionSchema = z
  .object({
    MONGODB_URI: z.string().trim().min(1, 'MONGODB_URI is required'),
    JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
    JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
    CLIENT_URL: z
      .string()
      .url('CLIENT_URL must be a full URL')
      .refine(notLocalhost, 'CLIENT_URL must not point at localhost in production'),
    MSG91_AUTH_KEY: z.string().trim().min(1, 'MSG91_AUTH_KEY is required (real OTP SMS)'),
    MSG91_TEMPLATE_ID: z.string().trim().min(1, 'MSG91_TEMPLATE_ID is required (real OTP SMS)'),
    CLOUDINARY_CLOUD_NAME: z.string().trim().min(1, 'CLOUDINARY_CLOUD_NAME is required'),
    CLOUDINARY_API_KEY: z.string().trim().min(1, 'CLOUDINARY_API_KEY is required'),
    CLOUDINARY_API_SECRET: z.string().trim().min(1, 'CLOUDINARY_API_SECRET is required'),
    DEV_FIXED_OTP: z
      .string()
      .optional()
      .refine((value) => !value, 'DEV_FIXED_OTP must not be set in production'),
  })
  .superRefine((values, ctx) => {
    if (values.JWT_SECRET === values.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT_SECRET and JWT_REFRESH_SECRET must be different',
      });
    }
  });

// Returns { ok, errors } instead of throwing so it is easy to test and easy to
// print every problem at once (instead of one at a time).
export function validateProductionEnv(source = process.env) {
  const parsed = productionSchema.safeParse(source);
  if (parsed.success) return { ok: true, errors: [] };
  const errors = parsed.error.issues.map((issue) => {
    const key = issue.path.join('.') || 'env';
    return `${key}: ${issue.message}`;
  });
  return { ok: false, errors };
}

export function assertProductionEnv(source = process.env) {
  if ((source.NODE_ENV || 'development') !== 'production') return;
  const { ok, errors } = validateProductionEnv(source);
  if (!ok) {
    console.error('[config] Refusing to start: the production environment is not safe yet.');
    for (const error of errors) console.error(`[config]   - ${error}`);
    console.error('[config] See docs/DEPLOYMENT.md and server/.env.example.');
    throw new Error('Invalid production configuration');
  }
}
