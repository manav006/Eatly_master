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
  riderPerKm: [0, 100000],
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
