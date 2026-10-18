import { z } from 'zod';
import mongoose from 'mongoose';

const objectId = z
  .string()
  .trim()
  .refine((value) => mongoose.isValidObjectId(value), 'Invalid id');

const variantSchema = z.object({
  name: z.string().trim().min(1, 'Variant name is required').max(40),
  price: z.coerce.number().int('Price must be in paise (whole number)').min(0),
  isAvailable: z.boolean().optional(),
});

const addonSchema = z.object({
  name: z.string().trim().min(1, 'Add-on name is required').max(40),
  price: z.coerce.number().int('Price must be in paise (whole number)').min(0),
  isAvailable: z.boolean().optional(),
});

const addonGroupSchema = z
  .object({
    name: z.string().trim().min(1, 'Group name is required').max(40),
    minSelect: z.coerce.number().int().min(0).default(0),
    maxSelect: z.coerce.number().int().min(1).default(1),
    addons: z.array(addonSchema).default([]),
  })
  .refine((group) => group.maxSelect >= group.minSelect, {
    message: 'maxSelect must be greater than or equal to minSelect',
  });

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(60),
  sortOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

export const updateCategorySchema = createCategorySchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: 'Provide at least one field to update' }
);

export const createItemSchema = z.object({
  category: objectId,
  name: z.string().trim().min(1, 'Item name is required').max(80),
  description: z.string().trim().max(400).optional(),
  price: z.coerce.number().int('Price must be in paise (whole number)').min(0),
  imageUrl: z.union([z.string().trim().url('Enter a valid image URL'), z.literal('')]).optional(),
  isVeg: z.boolean().optional(),
  isAvailable: z.boolean().optional(),
  isBestseller: z.boolean().optional(),
  gstPct: z.coerce.number().min(0).max(100).optional(),
  sortOrder: z.coerce.number().int().min(0).optional(),
  variants: z.array(variantSchema).optional(),
  addonGroups: z.array(addonGroupSchema).optional(),
});

export const updateItemSchema = createItemSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: 'Provide at least one field to update' }
);

export { objectId };
