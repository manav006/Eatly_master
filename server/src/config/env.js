import dotenv from 'dotenv';

dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 5000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI || '',
  devFixedOtp: process.env.DEV_FIXED_OTP || '123456',

  jwtSecret: process.env.JWT_SECRET || 'eatly-dev-access-secret-change-me',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'eatly-dev-refresh-secret-change-me',
  accessTokenTtl: process.env.JWT_ACCESS_TTL || '15m',
  refreshTokenTtlDays: Number(process.env.JWT_REFRESH_TTL_DAYS || 30),

  otpTtlMinutes: Number(process.env.OTP_TTL_MINUTES || 5),
  otpMaxAttempts: Number(process.env.OTP_MAX_ATTEMPTS || 5),

  msg91AuthKey: process.env.MSG91_AUTH_KEY || '',
  msg91TemplateId: process.env.MSG91_TEMPLATE_ID || '',

  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',

  bankEncryptionKey: process.env.BANK_ENCRYPTION_KEY || '',

  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',

  maxUploadMb: Number(process.env.MAX_UPLOAD_MB || 5),
};

export const cloudinaryConfigured = Boolean(
  env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret
);

export const isProduction = env.nodeEnv === 'production';
export const isTest = env.nodeEnv === 'test';
