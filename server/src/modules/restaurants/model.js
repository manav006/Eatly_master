import mongoose from 'mongoose';
import { RESTAURANT_STATUS, DOCUMENT_TYPES, WEEKDAYS } from '../../config/constants.js';

const hoursSchema = new mongoose.Schema(
  {
    day: { type: String, enum: WEEKDAYS, required: true },
    open: { type: String, default: '09:00' },
    close: { type: String, default: '22:00' },
    isClosed: { type: Boolean, default: false },
  },
  { _id: false }
);

const documentSchema = new mongoose.Schema(
  {
    type: { type: String, enum: Object.values(DOCUMENT_TYPES), required: true },
    number: { type: String, trim: true, default: '' },
    fileUrl: { type: String, trim: true, default: '' },
    publicId: { type: String, trim: true, default: '' },
    format: { type: String, trim: true, default: '' },
    verified: { type: Boolean, default: false },
  },
  { _id: true }
);

const bankSchema = new mongoose.Schema(
  {
    holderName: { type: String, trim: true, default: '' },
    accountNoEncrypted: { type: String, trim: true, default: '' },
    ifsc: { type: String, trim: true, uppercase: true, default: '' },
    upiId: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const restaurantSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    email: { type: String, lowercase: true, trim: true, default: '' },
    address: {
      line1: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      pincode: { type: String, trim: true, default: '' },
    },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: {
        type: [Number],
        default: [0, 0],
        validate: {
          validator: (value) => Array.isArray(value) && value.length === 2,
          message: 'Location must be [longitude, latitude]',
        },
      },
    },
    cuisines: { type: [String], default: [] },
    costForTwo: { type: Number, min: 0, default: 0 },
    isVegOnly: { type: Boolean, default: false },
    logoUrl: { type: String, trim: true, default: '' },
    coverUrl: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: Object.values(RESTAURANT_STATUS),
      default: RESTAURANT_STATUS.PENDING,
      index: true,
    },
    rejectReason: { type: String, trim: true, default: '' },
    isOpen: { type: Boolean, default: false },
    avgPrepTimeMin: { type: Number, min: 0, default: 20 },
    commissionPct: { type: Number, min: 0, max: 100, default: 20 },
    packagingFee: { type: Number, min: 0, default: 0 },
    minOrder: { type: Number, min: 0, default: 0 },
    ratingSum: { type: Number, min: 0, default: 0 },
    ratingAvg: { type: Number, min: 0, max: 5, default: 0 },
    ratingCount: { type: Number, min: 0, default: 0 },
    hours: { type: [hoursSchema], default: [] },
    documents: { type: [documentSchema], default: [] },
    bank: { type: bankSchema, default: () => ({}) },
  },
  { timestamps: true }
);

restaurantSchema.index({ location: '2dsphere' });
restaurantSchema.index({ status: 1, isOpen: 1 });

export const Restaurant = mongoose.model('Restaurant', restaurantSchema);
