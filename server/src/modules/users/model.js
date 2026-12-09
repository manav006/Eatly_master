import mongoose from 'mongoose';
import { ROLES } from '../../config/constants.js';

const addressSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, default: 'Home' },
    line1: { type: String, required: true, trim: true },
    line2: { type: String, trim: true, default: '' },
    landmark: { type: String, trim: true, default: '' },
    city: { type: String, required: true, trim: true },
    pincode: { type: String, required: true, trim: true },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: [0, 0] },
    },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true }
);

const userSchema = new mongoose.Schema(
  {
    // Phone and email are each optional, but at least one is required.
    // Missing values must stay "absent" (not null/'') for the sparse unique indexes.
    phone: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true },
    name: { type: String, trim: true, default: '' },
    // Everyone is a customer first. Admin is a server-set platform flag;
    // restaurant/rider are capabilities derived from their documents.
    role: { type: String, enum: Object.values(ROLES), default: ROLES.CUSTOMER },
    isSuperAdmin: { type: Boolean, default: false },
    avatarUrl: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true },
    fcmTokens: { type: [String], default: [] },
    addresses: { type: [addressSchema], default: [] },
    favorites: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant' }],
    acceptedTermsAt: { type: Date, default: null },
    acceptedTermsVersion: { type: String, trim: true, default: '' },
    deleteRequestedAt: { type: Date, default: null },
    deleteRequestReason: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { timestamps: true }
);

// Sparse: a user may have only a phone, only an email, or both.
userSchema.index({ phone: 1 }, { unique: true, sparse: true });
userSchema.index({ email: 1 }, { unique: true, sparse: true });

userSchema.pre('validate', function requireContact(next) {
  if (this.isSuperAdmin) this.role = ROLES.ADMIN;
  if (!this.phone && !this.email) {
    next(new Error('A phone number or an email address is required'));
    return;
  }
  next();
});

export const User = mongoose.model('User', userSchema);
export { addressSchema };
