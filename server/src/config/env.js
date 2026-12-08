import dotenv from 'dotenv';

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';

export const env = {
  nodeEnv,
  port: Number(process.env.PORT || 5000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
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
  // fixed | sms | email. Development defaults to the fixed OTP; production must
  // choose sms or email (the startup guard refuses fixed).
  otpChannel: process.env.OTP_CHANNEL || 'fixed',

  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  mailFrom: process.env.MAIL_FROM || '',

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

export const isProduction = env.nodeEnv === 'production';
export const isTest = env.nodeEnv === 'test';
