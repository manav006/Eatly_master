import { z } from 'zod';
import { DOCUMENT_TYPES, WEEKDAYS } from '../../config/constants.js';

const coordinates = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);

export const locationInput = z.union([
  coordinates,
  z.object({
    type: z.literal('Point').optional(),
    coordinates,
  }),
]);

const cuisines = z
  .union([z.string(), z.array(z.string())])
  .transform((value) => (Array.isArray(value) ? value : value.split(',')))
  .transform((values) => values.map((item) => item.trim()).filter(Boolean));

const urlOrEmpty = z.union([z.string().trim().url('Enter a valid URL'), z.literal('')]);

const addressInput = z.object({
  line1: z.string().trim().min(2, 'Address line 1 is required').max(160),
  city: z.string().trim().min(2, 'City is required').max(60),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Pincode must be 6 digits'),
});

export const registerRestaurantSchema = z.object({
  name: z.string().trim().min(2, 'Restaurant name is required').max(80),
  phone: z.string().trim().max(20).optional(),
  email: z.union([z.string().trim().email('Enter a valid email'), z.literal('')]).optional(),
  description: z.string().trim().max(600).optional(),
  address: addressInput,
  location: locationInput,
  cuisines: cuisines,
  costForTwo: z.coerce.number().int('Cost for two must be a whole number').min(0),
  isVegOnly: z.boolean().optional(),
  logoUrl: urlOrEmpty.optional(),
  coverUrl: urlOrEmpty.optional(),
});

export const updateRestaurantSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    phone: z.string().trim().max(20).optional(),
    email: z.union([z.string().trim().email('Enter a valid email'), z.literal('')]).optional(),
    description: z.string().trim().max(600).optional(),
    address: addressInput.partial().optional(),
    location: locationInput.optional(),
    cuisines: cuisines.optional(),
    costForTwo: z.coerce.number().int().min(0).optional(),
    isVegOnly: z.boolean().optional(),
    logoUrl: urlOrEmpty.optional(),
    coverUrl: urlOrEmpty.optional(),
    avgPrepTimeMin: z.coerce.number().int().min(0).max(180).optional(),
    packagingFee: z.coerce.number().int().min(0).optional(),
    minOrder: z.coerce.number().int().min(0).optional(),
    isOpen: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update',
  });

export const hoursSchema = z
  .array(
    z.object({
      day: z.enum(WEEKDAYS),
      open: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM (24-hour)'),
      close: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM (24-hour)'),
      isClosed: z.boolean().optional(),
    })
  )
  .min(1, 'Provide at least one day')
  .max(7, 'There are only 7 days in a week');

export const hoursPayloadSchema = z.object({ hours: hoursSchema });

export const documentsSchema = z
  .object({
    documents: z
      .array(
        z.object({
          type: z.enum(Object.values(DOCUMENT_TYPES)),
          number: z.string().trim().max(40).optional(),
          publicId: z.string().trim().max(300).optional(),
          format: z.string().trim().max(10).optional(),
        })
      )
      .min(1, 'Add at least one document'),
    bank: z
      .object({
        holderName: z.string().trim().min(2, 'Account holder name is required').max(80),
        accountNo: z.string().trim().min(6, 'Enter a valid bank account number').max(30),
        ifsc: z
          .string()
          .trim()
          .regex(/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/, 'Enter a valid IFSC code'),
        upiId: z.string().trim().max(80).optional(),
      })
      .optional(),
  })
  .refine(
    (value) => value.documents.some((doc) => doc.type === DOCUMENT_TYPES.FSSAI),
    { message: 'FSSAI licence is required', path: ['documents'] }
  );
