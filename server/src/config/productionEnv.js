import { z } from 'zod';

const notLocalhost = (value) => {
  try {
    const hostname = new URL(value).hostname;
    return !['localhost', '127.0.0.1', '0.0.0.0', '::1'].includes(hostname);
  } catch {
    return false;
  }
};

export const OTP_CHANNELS = ['fixed', 'sms', 'email'];

// Checks that apply whenever a channel is chosen (also outside production).
export function validateOtpChannelConfig(source = process.env) {
  const channel = source.OTP_CHANNEL || 'fixed';
  const errors = [];

  if (channel === 'email') {
    for (const key of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM']) {
      if (!source[key]) errors.push(`${key}: required when OTP_CHANNEL=email`);
    }
    const port = Number(source.SMTP_PORT || 587);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      errors.push('SMTP_PORT: must be a port number (1-65535) when OTP_CHANNEL=email');
    }
  }

  if (channel === 'sms') {
    for (const key of ['MSG91_AUTH_KEY', 'MSG91_TEMPLATE_ID']) {
      if (!source[key]) errors.push(`${key}: required when OTP_CHANNEL=sms`);
    }
  }

  return { channel, ok: errors.length === 0, errors };
}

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
    OTP_CHANNEL: z.enum(OTP_CHANNELS).optional(),
    MSG91_AUTH_KEY: z.string().trim().optional(),
    MSG91_TEMPLATE_ID: z.string().trim().optional(),
    SMTP_HOST: z.string().trim().optional(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).optional(),
    SMTP_USER: z.string().trim().optional(),
    SMTP_PASS: z.string().optional(),
    MAIL_FROM: z.string().trim().optional(),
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
  const errors = parsed.success
    ? []
    : parsed.error.issues.map((issue) => {
        const key = issue.path.join('.') || 'env';
        return `${key}: ${issue.message}`;
      });

  const channel = source.OTP_CHANNEL || 'fixed';
  if (channel === 'fixed') {
    errors.push(
      'OTP_CHANNEL: must be sms or email in production (fixed OTP is development only)'
    );
  }
  errors.push(...validateOtpChannelConfig(source).errors);

  return { ok: errors.length === 0, errors: [...new Set(errors)] };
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

// Called at startup in every environment: email/sms channels need their keys.
export function assertOtpChannelConfig(source = process.env) {
  const channel = source.OTP_CHANNEL || 'fixed';
  if (channel === 'fixed' && source.NODE_ENV === 'production') {
    console.error('[config] OTP_CHANNEL=fixed is not allowed in production. Use sms or email.');
    throw new Error('Invalid OTP channel configuration');
  }
  const { ok, errors } = validateOtpChannelConfig(source);
  if (!ok) {
    console.error(`[config] OTP_CHANNEL=${channel} is not configured correctly:`);
    for (const error of errors) console.error(`[config]   - ${error}`);
    throw new Error('Invalid OTP channel configuration');
  }
}
