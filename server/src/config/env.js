import dotenv from 'dotenv';

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';

export const env = {
  nodeEnv,
  port: Number(process.env.PORT || 5000),
  // Website origin for CORS and Socket.IO. Production must set CLIENT_URL
  // (validated at startup); the localhost default is development-only.
  clientUrl:
    process.env.CLIENT_URL || (nodeEnv === 'production' ? '' : 'http://localhost:5173'),
  mongodbUri: process.env.MONGODB_URI || '',
  devFixedOtp: process.env.DEV_FIXED_OTP || '123456',
  trustProxy:
    process.env.TRUST_PROXY !== undefined
      ? Number(process.env.TRUST_PROXY)
      : nodeEnv === 'production'
        ? 1
        : 0,
  // API docs are public in development; switch them off in production unless
  // you explicitly want them (ENABLE_API_DOCS=true).
  apiDocsEnabled:
    process.env.ENABLE_API_DOCS !== undefined
      ? process.env.ENABLE_API_DOCS === 'true'
      : nodeEnv !== 'production',

  jwtSecret: process.env.JWT_SECRET || 'eatly-dev-access-secret-change-me',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'eatly-dev-refresh-secret-change-me',
  accessTokenTtl: process.env.JWT_ACCESS_TTL || '15m',
  refreshTokenTtlDays: Number(process.env.JWT_REFRESH_TTL_DAYS || 30),

  otpTtlMinutes: Number(process.env.OTP_TTL_MINUTES || 5),
  otpMaxAttempts: Number(process.env.OTP_MAX_ATTEMPTS || 5),
  otpPhoneHourlyLimit: Number(process.env.OTP_PHONE_HOURLY_LIMIT || 5),
  otpIpHourlyLimit: Number(process.env.OTP_IP_HOURLY_LIMIT || 20),
  otpEmailHourlyLimit: Number(process.env.OTP_EMAIL_HOURLY_LIMIT || 5),
  otpResendCooldownSec: Number(process.env.OTP_RESEND_COOLDOWN_SEC || 60),
  // Phone and email login are independent: PHONE_OTP_MODE fixed|sms|off,
  // EMAIL_OTP_MODE smtp|off. Development defaults to the fixed phone OTP.
  phoneOtpMode: process.env.PHONE_OTP_MODE || 'fixed',
  emailOtpMode: process.env.EMAIL_OTP_MODE || 'off',
  demoOtp: process.env.DEMO_OTP || '123456',
  demoDbName: process.env.DEMO_DB_NAME || '',
  // Platform owner: the account that verifies this email (or phone) becomes
  // super admin. Set in the server environment only, never sent to clients.
  superAdminEmail: process.env.SUPER_ADMIN_EMAIL || '',
  superAdminPhone: process.env.SUPER_ADMIN_PHONE || '',
  // Public portfolio demo only: enables one-click demo logins (seeded
  // @demo.eatly.test accounts) and allows the fixed phone OTP in production
  // when the database is also DEMO_DB_NAME. Never enable on a deployment
  // with real users or real data.
  demoMode: process.env.DEMO_MODE === 'true',

  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  mailFrom: process.env.MAIL_FROM || '',
  // Email provider: smtp (Nodemailer) or brevo (HTTPS API, works on hosts
  // that block outbound SMTP ports, e.g. Render's free plan).
  mailProvider: process.env.MAIL_PROVIDER || 'smtp',
  brevoApiKey: process.env.BREVO_API_KEY || '',
  mailFromEmail: process.env.MAIL_FROM_EMAIL || '',
  mailFromName: process.env.MAIL_FROM_NAME || 'Eatly',
  mailTimeoutMs: Number(process.env.MAIL_TIMEOUT_MS || 10000),

  msg91AuthKey: process.env.MSG91_AUTH_KEY || '',
  msg91TemplateId: process.env.MSG91_TEMPLATE_ID || '',
  msg91SenderId: process.env.MSG91_SENDER_ID || '',

  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',

  bankEncryptionKey: process.env.BANK_ENCRYPTION_KEY || '',

  maxUploadMb: Number(process.env.MAX_UPLOAD_MB || 5),

  sentryDsn: process.env.SENTRY_DSN || '',
  geocodingProviderUrl:
    process.env.GEOCODING_PROVIDER_URL || 'https://nominatim.openstreetmap.org',
  geocodingUserAgent:
    process.env.GEOCODING_USER_AGENT || 'Eatly/0.1 (support@eatly.in)',
};

export const cloudinaryConfigured = Boolean(
  env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret
);

// Read at call time so tests can toggle these without re-importing.
export function isDemoMode(source = process.env) {
  return source.DEMO_MODE === 'true';
}

export function currentPhoneOtpMode(source = process.env) {
  return source.PHONE_OTP_MODE || env.phoneOtpMode || 'fixed';
}

export function currentEmailOtpMode(source = process.env) {
  return source.EMAIL_OTP_MODE || env.emailOtpMode || 'off';
}

export const MAIL_PROVIDERS = ['smtp', 'brevo'];

// Read at call time so tests can switch providers without re-importing.
export function currentMailProvider(source = process.env) {
  const provider = String(source.MAIL_PROVIDER ?? env.mailProvider ?? 'smtp').trim().toLowerCase();
  return provider || 'smtp';
}

// The fixed phone OTP value: DEMO_OTP in demo mode, DEV_FIXED_OTP otherwise.
export function fixedOtpValue(source = process.env) {
  return isDemoMode(source) ? source.DEMO_OTP || env.demoOtp || '123456' : source.DEV_FIXED_OTP || env.devFixedOtp || '123456';
}

export function currentSuperAdminEmail(source = process.env) {
  return String(source.SUPER_ADMIN_EMAIL || env.superAdminEmail || '').trim().toLowerCase();
}

export function currentSuperAdminPhone(source = process.env) {
  return String(source.SUPER_ADMIN_PHONE || env.superAdminPhone || '').trim();
}

// Admin routes/socket accept a session only when it used a real OTP channel.
// A fixed_otp session is accepted solely in plain local development
// (non-production and DEMO_MODE off) to keep local work easy.
export function adminAuthAcceptable(authMethod, source = process.env) {
  if (authMethod && authMethod !== 'fixed_otp') return true;
  const nodeEnv = source.NODE_ENV || env.nodeEnv || 'development';
  return nodeEnv !== 'production' && source.DEMO_MODE !== 'true';
}

export const isProduction = env.nodeEnv === 'production';
export const isTest = env.nodeEnv === 'test';
