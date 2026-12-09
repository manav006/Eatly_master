import mongoose from 'mongoose';

// One invitation for someone to become an admin. It is consumed only when
// that email signs in with a real verified email OTP, and only once.
const adminInviteSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

adminInviteSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
adminInviteSchema.index({ email: 1, usedAt: 1, expiresAt: -1 });

export const AdminInvite = mongoose.model('AdminInvite', adminInviteSchema);
