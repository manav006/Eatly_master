import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      unique: true,
    },
    gateway: { type: String, enum: ['razorpay'], default: 'razorpay' },
    gatewayOrderId: { type: String, default: null },
    gatewayPaymentId: { type: String, default: null },
    amount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['pending', 'paid', 'failed'],
      default: 'pending',
    },
    refundAmount: { type: Number, min: 0, default: 0 },
    refundStatus: {
      type: String,
      enum: ['none', 'initiated', 'processed', 'manual', 'failed'],
      default: 'none',
    },
    processedEventIds: { type: [String], default: [] },
    rawWebhook: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

export const Payment = mongoose.model('Payment', paymentSchema);
