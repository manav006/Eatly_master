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
    phone: { type: String, required: true, unique: true, trim: true },
    email: { type: String, lowercase: true, trim: true, default: '' },
    name: { type: String, trim: true, default: '' },
    role: { type: String, enum: Object.values(ROLES), default: ROLES.CUSTOMER },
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

export const User = mongoose.model('User', userSchema);
export { addressSchema };
