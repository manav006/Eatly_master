import mongoose from 'mongoose';

const NOTIFICATION_TTL_SECONDS = 30 * 24 * 60 * 60;

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    body: { type: String, default: '', maxlength: 500 },
    data: {
      orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
      restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', default: null },
      demo: { type: Boolean, default: false },
    },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });
// MongoDB TTL: delete notifications 30 days after they were created.
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: NOTIFICATION_TTL_SECONDS });

export const Notification = mongoose.model('Notification', notificationSchema);
export { NOTIFICATION_TTL_SECONDS };
