import { z } from 'zod';
import { escapeRegex } from '../restaurants/discovery.service.js';
import { ORDER_STATUS, ROLES } from '../../config/constants.js';
import { listRestaurantsQuerySchema } from './schema.js';

export const id = z.string().regex(/^[a-f\d]{24}$/i, 'Expected a MongoDB ID');
const page = listRestaurantsQuerySchema.pick({ page: true, limit: true });
const text = z.string().trim().min(1).max(100);
const date = z.string().date().or(z.string().datetime({ offset: true }));
const boundary = (end) => date.transform((value) => new Date(value.length === 10
  ? value + (end ? 'T23:59:59.999+05:30' : 'T00:00:00+05:30') : value));
const dates = z.object({ from: boundary(false).optional(), to: boundary(true).optional() });
const ordered = (schema) => schema.strict().refine(q => !q.from || !q.to || q.from <= q.to,
  { message: 'from must be on or before to' });
export const dashboardQuery = ordered(dates);
export const ordersQuery = ordered(page.merge(dates).extend({
  status: z.enum(Object.values(ORDER_STATUS)).optional(), restaurant: id.optional(),
  rider: id.optional(), customerPhone: z.string().regex(/^(?:\+?91)?\d{10}$/).optional(),
  orderNo: text.optional(),
}));
export const auditQuery = ordered(page.merge(dates).extend({
  admin: id.optional(), action: text.optional(), targetType: text.optional(), targetId: text.optional(),
}));
export const usersQuery = page.extend({ role: z.enum(Object.values(ROLES)).optional(), q: text.optional() }).strict();
export const commission = z.object({ commissionPct: z.number().min(0).max(50) }).strict();
export const reassign = z.object({ riderId: id.optional() }).strict();
export const empty = z.object({}).strict();
export const settingsLimits = {
  serviceRadiusKm: [0.1, 100], minOrder: [0, 1000000], defaultCommissionPct: [0, 50],
  platformFee: [0, 100000], deliveryFeeBase: [0, 100000], deliveryFeeBaseKm: [0, 100],
  deliveryFeePerExtraKm: [0, 100000], acceptTimeoutMin: [1, 120], riderOfferTimeoutSec: [1, 600],
  riderSearchRadiusKm: [0.1, 100], riderAlertMin: [1, 120], riderBasePay: [0, 100000],
  riderPerKm: [0, 100000], reviewWindowDays: [1, 90],
};
export const fractional = ['serviceRadiusKm', 'deliveryFeeBaseKm', 'riderSearchRadiusKm', 'defaultCommissionPct'];
export const settingsBody = z.object(Object.fromEntries(Object.entries(settingsLimits).map(([key, [min, max]]) => {
  const number = z.number().min(min).max(max);
  return [key, (fractional.includes(key) ? number : number.int()).optional()];
}))).strict().refine(body => Object.keys(body).length > 0, 'Supply at least one setting');
export function dateFilter({ from, to }, field) {
  if (!from && !to) return {};
  return { [field]: { ...(from && { $gte: from }), ...(to && { $lte: to }) } };
}
export function literalSearch(value) {
  return new RegExp(escapeRegex(value), 'i');
}

// ---- Phase 7 Part B ----

const boolParam = z.enum(['true', 'false', '1', '0']).transform((value) => value === 'true' || value === '1');
const csvFormat = z.enum(['json', 'csv']).optional();
const couponFields = {
  code: z.string().trim().min(2).max(30).transform((value) => value.toUpperCase()),
  type: z.enum(['percent', 'flat']),
  value: z.number().int().min(1),
  maxDiscount: z.number().int().min(1).nullable().optional(),
  minOrder: z.number().int().min(0).optional(),
  validFrom: z.coerce.date().nullable().optional(),
  validTo: z.coerce.date().nullable().optional(),
  usageLimit: z.number().int().min(0).optional(),
  perUserLimit: z.number().int().min(0).optional(),
  restaurant: id.nullable().optional(),
  isActive: z.boolean().optional(),
};
function couponRules(coupon) {
  if (coupon.type === 'percent' && coupon.value > 100) return 'A percent coupon cannot be more than 100';
  if (coupon.validFrom && coupon.validTo && coupon.validFrom > coupon.validTo) return 'validFrom must be before validTo';
  return null;
}
function withCouponRules(schema) {
  return schema.superRefine((coupon, ctx) => {
    const issue = couponRules(coupon);
    if (issue) ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue, path: ['value'] });
  });
}
export const couponBody = withCouponRules(z.object(couponFields));
export const couponPatch = withCouponRules(
  z.object(couponFields).partial().refine((body) => Object.keys(body).length > 0, 'Supply at least one field')
);
export const couponsQuery = page
  .extend({
    q: text.optional(),
    active: boolParam.optional(),
    restaurant: id.optional(),
  })
  .strict();

const bannerFields = {
  title: z.string().trim().min(2).max(80),
  imageUrl: z.string().trim().url('Enter a valid image URL'),
  linkType: z.enum(['none', 'restaurant', 'coupon']).optional(),
  linkTarget: z.string().trim().max(120).optional(),
  startsAt: z.coerce.date().nullable().optional(),
  endsAt: z.coerce.date().nullable().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
};
function bannerRules(banner) {
  if (banner.startsAt && banner.endsAt && banner.startsAt > banner.endsAt) return 'startsAt must be before endsAt';
  if (banner.linkType === 'restaurant' && !id.safeParse(banner.linkTarget).success) return 'linkTarget must be a restaurant id';
  if (banner.linkType === 'coupon' && !banner.linkTarget) return 'linkTarget must be a coupon code';
  return null;
}
function withBannerRules(schema) {
  return schema.superRefine((banner, ctx) => {
    const issue = bannerRules(banner);
    if (issue) ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue, path: ['linkTarget'] });
  });
}
export const bannerBody = withBannerRules(z.object(bannerFields));
export const bannerPatch = withBannerRules(
  z.object(bannerFields).partial().refine((body) => Object.keys(body).length > 0, 'Supply at least one field')
);
export const bannersQuery = page.extend({ active: boolParam.optional() }).strict();

export const cashDepositBody = z
  .object({
    amount: z.number().int().positive('Enter an amount in paise'),
    reference: z.string().trim().max(60).optional(),
    note: z.string().trim().max(200).optional(),
  })
  .strict();

export const payoutGenerate = z
  .object({
    partyType: z.enum(['restaurant', 'rider']),
    periodStart: z.coerce.date(),
    periodEnd: z.coerce.date(),
  })
  .strict()
  .refine((body) => body.periodStart <= body.periodEnd, 'periodStart must be before periodEnd');

export const payoutsQuery = ordered(
  page
    .merge(dates)
    .extend({
      partyType: z.enum(['restaurant', 'rider']).optional(),
      status: z.enum(['pending', 'paid']).optional(),
      party: id.optional(),
      format: csvFormat,
    })
);

export const markPaidBody = z
  .object({
    reference: z.string().trim().max(80).optional(),
    note: z.string().trim().max(200).optional(),
  })
  .strict();

export const salesReportQuery = ordered(
  dates.extend({ groupBy: z.enum(['day', 'restaurant']).default('day'), format: csvFormat })
);
export const cancellationsReportQuery = ordered(dates.extend({ format: csvFormat }));
export const ridersReportQuery = ordered(dates.extend({ format: csvFormat }));
