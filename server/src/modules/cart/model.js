import mongoose from 'mongoose';

const cartItemSchema = new mongoose.Schema(
  {
    menuItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MenuItem',
      required: true,
    },
    variantId: { type: mongoose.Schema.Types.ObjectId, default: null },
    addons: [{ type: mongoose.Schema.Types.ObjectId }],
    quantity: { type: Number, min: 1, max: 20, default: 1 },
    note: { type: String, trim: true, maxlength: 120, default: '' },
  },
  { _id: true }
);

const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    restaurant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: true,
    },
    items: { type: [cartItemSchema], default: [] },
  },
  { timestamps: true }
);

export const Cart = mongoose.model('Cart', cartSchema);
