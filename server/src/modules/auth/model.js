import mongoose from 'mongoose';

const otpSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, index: true, trim: true },
    otpHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const refreshTokenSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    device: { type: String, default: 'web' },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// One row per OTP request. Used to rate limit per phone AND per IP without
// Redis (TTL deletes the rows after an hour).
const otpRequestSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, trim: true },
    ip: { type: String, default: '' },
  },
  { timestamps: true }
);
otpRequestSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 });
otpRequestSchema.index({ phone: 1, createdAt: -1 });
otpRequestSchema.index({ ip: 1, createdAt: -1 });

export const Otp = mongoose.model('Otp', otpSchema);
export const RefreshToken = mongoose.model('RefreshToken', refreshTokenSchema);
export const OtpRequest = mongoose.model('OtpRequest', otpRequestSchema);
