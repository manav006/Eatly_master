import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      unique: true,
    },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    rider: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    restaurantRating: { type: Number, required: true, min: 1, max: 5 },
    riderRating: { type: Number, min: 1, max: 5, default: null },
    comment: { type: String, maxlength: 500, default: '' },
    restaurantReply: { type: String, maxlength: 300, default: '' },
    restaurantReplyAt: { type: Date, default: null },
    isHidden: { type: Boolean, default: false },
    hiddenAt: { type: Date, default: null },
    hiddenBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

reviewSchema.index({ restaurant: 1, isHidden: 1, createdAt: -1 });
reviewSchema.index({ customer: 1, createdAt: -1 });
reviewSchema.index({ rider: 1, createdAt: -1 });

export const Review = mongoose.model('Review', reviewSchema);
