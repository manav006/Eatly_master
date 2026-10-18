import mongoose from 'mongoose';
import { DEFAULT_GST_PCT } from '../../config/constants.js';

const variantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    isAvailable: { type: Boolean, default: true },
  },
  { _id: true }
);

const addonSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    isAvailable: { type: Boolean, default: true },
  },
  { _id: true }
);

const addonGroupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    minSelect: { type: Number, min: 0, default: 0 },
    maxSelect: { type: Number, min: 1, default: 1 },
    addons: { type: [addonSchema], default: [] },
  },
  { _id: true }
);

const menuCategorySchema = new mongoose.Schema(
  {
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    name: { type: String, required: true, trim: true },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

menuCategorySchema.index({ restaurant: 1, sortOrder: 1 });

const menuItemSchema = new mongoose.Schema(
  {
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuCategory', required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    price: { type: Number, required: true, min: 0 },
    imageUrl: { type: String, trim: true, default: '' },
    isVeg: { type: Boolean, default: true },
    isAvailable: { type: Boolean, default: true },
    isBestseller: { type: Boolean, default: false },
    gstPct: { type: Number, min: 0, max: 100, default: DEFAULT_GST_PCT },
    sortOrder: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null },
    variants: { type: [variantSchema], default: [] },
    addonGroups: { type: [addonGroupSchema], default: [] },
  },
  { timestamps: true }
);

menuItemSchema.index({ restaurant: 1, category: 1 });

export const MenuCategory = mongoose.model('MenuCategory', menuCategorySchema);
export const MenuItem = mongoose.model('MenuItem', menuItemSchema);
