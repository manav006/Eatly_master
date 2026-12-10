import { z } from 'zod';

const notLocalhost = (value) => {
  try {
    const hostname = new URL(value).hostname;
    return !['localhost', '127.0.0.1', '0.0.0.0', '::1'].includes(hostname);
  } catch {
    return false;
  }
};

export const PHONE_OTP_MODES = ['fixed', 'sms', 'off'];
export const EMAIL_OTP_MODES = ['smtp', 'off'];

// Database name from a MongoDB URI path (…mongodb.net/<dbName>?…).
export function databaseNameFromUri(uri = '') {
  try {
    const name = new URL(String(uri)).pathname.replace(/^\//, '').split('/')[0];
    return name ? decodeURIComponent(name) : '';
  } catch {
    return '';
  }
}

// A fixed phone OTP in production is allowed only for the public portfolio
// demo: DEMO_MODE=true AND the connected database is the demo database.
export function demoFixedOtpAllowed(source = process.env) {
  if (source.DEMO_MODE !== 'true') return false;
  const demoDbName = String(source.DEMO_DB_NAME || '').trim();
  if (!demoDbName) return false;
  return databaseNameFromUri(source.MONGODB_URI) === demoDbName;
}

// Checks that apply whenever login modes are chosen (also outside production).
export function validateOtpModeConfig(source = process.env) {
  const errors = [];

  if (source.OTP_CHANNEL !== undefined && source.OTP_CHANNEL !== '') {
    errors.push(
      'OTP_CHANNEL is no longer supported. Remove it and use PHONE_OTP_MODE (fixed|sms|off) and EMAIL_OTP_MODE (smtp|off) instead.'
    );
  }

  const phoneMode = source.PHONE_OTP_MODE || 'fixed';
  if (!PHONE_OTP_MODES.includes(phoneMode)) {
    errors.push('PHONE_OTP_MODE: must be fixed, sms or off');
  }
  if (phoneMode === 'sms') {
    for (const key of ['MSG91_AUTH_KEY', 'MSG91_TEMPLATE_ID']) {
      if (!source[key]) errors.push(`${key}: required when PHONE_OTP_MODE=sms`);
    }
  }
  if (
    phoneMode === 'fixed' &&
    source.NODE_ENV === 'production' &&
    !demoFixedOtpAllowed(source)
  ) {
    errors.push(
      'PHONE_OTP_MODE: fixed is not allowed in production unless DEMO_MODE=true and MONGODB_URI connects to the DEMO_DB_NAME database (development/demo only)'
    );
  }

  const emailMode = source.EMAIL_OTP_MODE || 'off';
  if (!EMAIL_OTP_MODES.includes(emailMode)) {
    errors.push('EMAIL_OTP_MODE: must be smtp or off');
  }
  const mailProvider = String(source.MAIL_PROVIDER || 'smtp').trim().toLowerCase();
  if (!['smtp', 'brevo'].includes(mailProvider)) {
    errors.push('MAIL_PROVIDER: must be smtp or brevo');
  }
  if (emailMode === 'smtp') {
    if (mailProvider === 'brevo') {
      for (const key of ['BREVO_API_KEY', 'MAIL_FROM_EMAIL', 'MAIL_FROM_NAME']) {
        if (!source[key]) {
          errors.push(`${key}: required when EMAIL_OTP_MODE=smtp and MAIL_PROVIDER=brevo`);
        }
      }
    } else {
      for (const key of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM']) {
        if (!source[key]) errors.push(`${key}: required when EMAIL_OTP_MODE=smtp`);
      }
      const port = Number(source.SMTP_PORT || 587);
      if (!Number.isInteger(port) || port < 1 || port > 65535) {
        errors.push('SMTP_PORT: must be a port number (1-65535) when EMAIL_OTP_MODE=smtp');
      }
    }
  }

  if (phoneMode === 'off' && emailMode === 'off') {
    errors.push(
      'Login modes: at least one of PHONE_OTP_MODE or EMAIL_OTP_MODE must be enabled (both are off)'
    );
  }

  return { phoneMode, emailMode, ok: errors.length === 0, errors };
}

// In production every value must be real: no dev fallbacks, no fixed OTP
// (except the DEMO_MODE + DEMO_DB_NAME portfolio demo above).
const productionSchema = z
  .object({
    MONGODB_URI: z.string().trim().min(1, 'MONGODB_URI is required'),
    JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
    JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
    CLIENT_URL: z
      .string()
      .url('CLIENT_URL must be a full URL')
      .refine(notLocalhost, 'CLIENT_URL must not point at localhost in production'),
    PHONE_OTP_MODE: z.enum(PHONE_OTP_MODES).optional(),
    EMAIL_OTP_MODE: z.enum(EMAIL_OTP_MODES).optional(),
    SUPER_ADMIN_EMAIL: z
      .string()
      .trim()
      .toLowerCase()
      .email('SUPER_ADMIN_EMAIL must be a valid email address'),
    SUPER_ADMIN_PHONE: z.string().trim().optional(),
    DEMO_OTP: z.string().trim().optional(),
    DEMO_DB_NAME: z.string().trim().optional(),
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
    // Checked below (not here) because the demo exception may allow it.
    DEV_FIXED_OTP: z.string().optional(),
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

  if (source.DEV_FIXED_OTP && !demoFixedOtpAllowed(source)) {
    errors.push('DEV_FIXED_OTP: must not be set in production');
  }
  errors.push(...validateOtpModeConfig(source).errors);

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

// We cannot detect a blocked SMTP port from here, so warn loudly when SMTP is
// chosen for a deployed app: free hosts such as Render block 25, 465 and 587.
export function mailConfigWarnings(source = process.env) {
  const warnings = [];
  const emailMode = source.EMAIL_OTP_MODE || 'off';
  const provider = String(source.MAIL_PROVIDER || 'smtp').trim().toLowerCase();
  const deployed = source.NODE_ENV === 'production' || source.DEMO_MODE === 'true';
  if (emailMode === 'smtp' && provider === 'smtp' && deployed) {
    warnings.push(
      'MAIL_PROVIDER=smtp: many free hosts (for example Render free) block outbound SMTP ports 25, 465 and 587. If email OTP does not arrive, set MAIL_PROVIDER=brevo - see docs/DEPLOYMENT.md, "Email OTP on Render free".'
    );
  }
  return warnings;
}

// Called at startup in every environment: chosen login modes need their keys,
// and a leftover OTP_CHANNEL gets a clear migration error.
export function assertOtpModeConfig(source = process.env) {
  const { ok, errors } = validateOtpModeConfig(source);
  if (!ok) {
    console.error('[config] Login (OTP) configuration is not correct:');
    for (const error of errors) console.error(`[config]   - ${error}`);
    console.error('[config] See docs/DEPLOYMENT.md and server/.env.example.');
    throw new Error('Invalid OTP mode configuration');
  }
  for (const warning of mailConfigWarnings(source)) {
    console.warn(`[config] WARNING: ${warning}`);
  }
}
