import mongoose from 'mongoose';

const payoutSchema = new mongoose.Schema(
  {
    partyType: { type: String, enum: ['restaurant', 'rider'], required: true },
    party: { type: mongoose.Schema.Types.ObjectId, required: true },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    gross: { type: Number, required: true, min: 0 },
    commission: { type: Number, required: true, min: 0 },
    taxes: { type: Number, required: true, min: 0, default: 0 },
    net: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['pending', 'paid'], default: 'pending' },
    reference: { type: String, default: '' },
    note: { type: String, default: '' },
    ordersCount: { type: Number, default: 0 },
    paidAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

payoutSchema.index({ partyType: 1, party: 1, periodStart: 1, periodEnd: 1 });
payoutSchema.index({ status: 1, createdAt: -1 });

const riderDepositSchema = new mongoose.Schema(
  {
    rider: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 1 },
    reference: { type: String, default: '' },
    note: { type: String, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    at: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

riderDepositSchema.index({ rider: 1, at: -1 });

export const Payout = mongoose.model('Payout', payoutSchema);
export const RiderDeposit = mongoose.model('RiderDeposit', riderDepositSchema);
