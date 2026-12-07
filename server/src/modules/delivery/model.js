import mongoose from 'mongoose';
import {
  DELIVERY_STATUS,
  OFFER_RESPONSE,
  RIDER_KYC_STATUS,
  VEHICLE_TYPES,
} from '../../config/constants.js';

const kycDocSchema = new mongoose.Schema(
  {
    type: { type: String, required: true },
    number: { type: String, default: '' },
    publicId: { type: String, default: '' },
    format: { type: String, default: '' },
    verified: { type: Boolean, default: false },
  },
  { _id: false }
);

const riderProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    vehicleType: { type: String, enum: VEHICLE_TYPES, default: 'bike' },
    vehicleNo: { type: String, trim: true, default: '' },
    licenseNo: { type: String, trim: true, default: '' },
    kycStatus: {
      type: String,
      enum: Object.values(RIDER_KYC_STATUS),
      default: RIDER_KYC_STATUS.PENDING,
    },
    rejectReason: { type: String, default: '' },
    kycDocs: { type: [kycDocSchema], default: [] },
    isOnline: { type: Boolean, default: false },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: [0, 0] },
    },
    lastSeenAt: { type: Date, default: null },
    ratingSum: { type: Number, min: 0, default: 0 },
    ratingAvg: { type: Number, min: 0, max: 5, default: 0 },
    ratingCount: { type: Number, min: 0, default: 0 },
    cashInHand: { type: Number, default: 0, min: 0 },
    bank: {
      holderName: { type: String, default: '' },
      accountNoEncrypted: { type: String, default: '' },
      ifsc: { type: String, default: '' },
      upiId: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

riderProfileSchema.index({ location: '2dsphere' });
riderProfileSchema.index({ isOnline: 1, kycStatus: 1 });

const offerSchema = new mongoose.Schema(
  {
    rider: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    offeredAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    response: {
      type: String,
      enum: Object.values(OFFER_RESPONSE),
      default: OFFER_RESPONSE.PENDING,
    },
  },
  { _id: false }
);

const deliverySchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    rider: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    status: {
      type: String,
      enum: Object.values(DELIVERY_STATUS),
      default: DELIVERY_STATUS.SEARCHING,
    },
    offers: { type: [offerSchema], default: [] },
    reassignedAt: { type: Date, default: null },
    searchStartedAt: { type: Date, default: Date.now },
    assignedAt: { type: Date, default: null },
    reachedRestaurantAt: { type: Date, default: null },
    pickedUpAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    alertedAt: { type: Date, default: null },
    distanceKm: { type: Number, default: null },
    earning: { type: Number, default: null },
    payoutId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payout', default: null },
  },
  { timestamps: true }
);

deliverySchema.index({ rider: 1, status: 1 });
deliverySchema.index({ status: 1, createdAt: 1 });
deliverySchema.index({ status: 1, deliveredAt: 1, payoutId: 1 });

export const RiderProfile = mongoose.model('RiderProfile', riderProfileSchema);
export const Delivery = mongoose.model('Delivery', deliverySchema);
