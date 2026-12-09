import { fractional, settingsLimits } from '../modules/admin/filters.js';
import { ORDER_STATUS, ROLES } from './constants.js';

const str = { type: 'string' };
const id = { ...str, pattern: '^[a-fA-F0-9]{24}$' };
const page = { page: { type: 'integer', minimum: 1, default: 1 },
  limit: { type: 'integer', minimum: 1, maximum: 50, default: 10 } };
const date = { ...str, description: 'Inclusive ISO timestamp or YYYY-MM-DD in India Standard Time.' };
const range = { from: date, to: date };
const csv = { format: { ...str, enum: ['json', 'csv'], description: 'csv downloads the rows as a file.' } };
const money = { type: 'integer', minimum: 0, description: 'Integer paise.' };
const coupon = {
  code: { ...str, minLength: 2, maxLength: 30, description: 'Stored uppercase.' },
  type: { ...str, enum: ['percent', 'flat'] },
  value: { type: 'integer', minimum: 1, description: 'Percent (1-100) or flat paise.' },
  maxDiscount: { ...money, nullable: true },
  minOrder: money,
  validFrom: { ...str, format: 'date-time', nullable: true },
  validTo: { ...str, format: 'date-time', nullable: true },
  usageLimit: { type: 'integer', minimum: 0, description: '0 = unlimited.' },
  perUserLimit: { type: 'integer', minimum: 0, description: '0 = unlimited.' },
  restaurant: { ...id, nullable: true, description: 'Optional restaurant scope.' },
  isActive: { type: 'boolean' },
};
const banner = {
  title: { ...str, minLength: 2, maxLength: 80 },
  imageUrl: { ...str, description: 'Upload first with POST /uploads/image and paste its URL.' },
  linkType: { ...str, enum: ['none', 'restaurant', 'coupon'] },
  linkTarget: { ...str, description: 'Restaurant id or coupon code, depending on linkType.' },
  startsAt: { ...str, format: 'date-time', nullable: true },
  endsAt: { ...str, format: 'date-time', nullable: true },
  isActive: { type: 'boolean' },
  sortOrder: { type: 'integer', minimum: 0, maximum: 1000 },
};
const payout = {
  partyType: { ...str, enum: ['restaurant', 'rider'] },
  periodStart: { ...str, format: 'date-time' },
  periodEnd: { ...str, format: 'date-time' },
};
const settings = Object.fromEntries(Object.entries(settingsLimits).map(([key, [minimum, maximum]]) =>
  [key, { type: fractional.includes(key) ? 'number' : 'integer', minimum, maximum }]));

function operation(summary, { path, query = {}, body, required = [], result = 'Successful response' } = {}) {
  const parameters = Object.entries(query).map(([name, schema]) => ({ name, schema, in: 'query' }));
  if (path) parameters.unshift({ name: path, schema: id, required: true, in: 'path' });
  return { summary, tags: ['Admin'], security: [{ bearerAuth: [] }], parameters,
    ...(body && { requestBody: { required: Boolean(required.length || body === settings), content: {
      'application/json': { schema: { type: 'object', properties: body, additionalProperties: false,
        ...(required.length && { required }), ...(body === settings && { minProperties: 1 }) } },
    } } }),
    responses: { 200: { description: result }, 400: { description: 'Invalid input' },
      401: { description: 'Authentication required' }, 403: { description: 'Admin access required or protected admin account' },
      404: { description: 'Resource missing' }, 409: { description: 'Action conflicts with current state' } },
  };
}
export const adminPaths = {
  '/admin/dashboard': { get: operation('Order KPIs and seven daily IST totals', { query: range,
    result: 'Range counts, delivered GMV and average in paise, status counts, current restaurant and rider counts, daily series.' }) },
  '/admin/orders': { get: operation('Search orders, newest first', { query: { ...range, ...page,
    status: { ...str, enum: Object.values(ORDER_STATUS) }, restaurant: id, rider: id, customerPhone: str, orderNo: str } }) },
  '/admin/orders/{id}': { get: operation('Order, items, timeline, restaurant and rider', { path: 'id' }) },
  '/admin/orders/{id}/cancel': { post: operation('Cancel an active order', { path: 'id', body: {
    reason: { ...str, minLength: 1, maxLength: 300 } }, required: ['reason'] }) },
  '/admin/orders/{id}/reassign-rider': { post: operation('Restart rider assignment before pickup', { path: 'id',
    body: { riderId: { ...id, description: 'Optional approved online rider user or profile ID' } } }) },
  '/admin/audit-logs': { get: operation('List admin writes, newest first', { query: {
    ...page, ...range, admin: id, targetType: str, targetId: str, action: str } }) },
  '/admin/users': { get: operation('Find users by name, phone or email', { query: { ...page, role: { ...str, enum: Object.values(ROLES) }, q: str } }) },
  '/admin/users/{id}/block': { patch: operation('Block user and disconnect their sockets', { path: 'id' }) },
  '/admin/users/{id}/unblock': { patch: operation('Restore user access', { path: 'id' }) },
  '/admin/restaurants/{restaurantId}/commission': { patch: operation('Set commission percent', { path: 'restaurantId',
    body: { commissionPct: { type: 'number', minimum: 0, maximum: 50 } }, required: ['commissionPct'] }) },
  '/admin/restaurants/{restaurantId}/unsuspend': { patch: operation('Restore suspended restaurant to approved', { path: 'restaurantId' }) },
  '/admin/settings': { get: operation('Read editable settings with defaults'),
    put: operation('Update supplied settings. Monetary amounts are integer paise.', { body: settings }) },

  '/admin/coupons': {
    get: operation('List coupons with how many orders used each one', { query: { ...page,
      q: str, active: { type: 'boolean' }, restaurant: id } }),
    post: operation('Create a coupon', { body: coupon, required: ['code', 'type', 'value'] }),
  },
  '/admin/coupons/{couponId}': {
    get: operation('One coupon with its usage count', { path: 'couponId' }),
    patch: operation('Update coupon fields', { path: 'couponId', body: coupon }),
    delete: operation('Delete a coupon, or deactivate it if it was already used', { path: 'couponId' }),
  },
  '/admin/banners': {
    get: operation('List home banners', { query: { ...page, active: { type: 'boolean' } } }),
    post: operation('Create a home banner', { body: banner, required: ['title', 'imageUrl'] }),
  },
  '/admin/banners/{bannerId}': {
    get: operation('One banner', { path: 'bannerId' }),
    patch: operation('Update banner fields', { path: 'bannerId', body: banner }),
    delete: operation('Delete a banner', { path: 'bannerId' }),
  },
  '/admin/riders/{riderId}/cash-deposit': {
    post: operation('Record cash handed in by a rider (lowers cash in hand, never below zero)', { path: 'riderId',
      body: { amount: { ...money, minimum: 1 }, reference: str, note: str }, required: ['amount'] }),
  },
  '/admin/riders/{riderId}/cash-ledger': {
    get: operation('Cash collected per delivery and all deposits for a rider', { path: 'riderId' }),
  },
  '/admin/payouts/generate': {
    post: operation('Create pending payouts for delivered orders or deliveries in a period (safe to repeat)', {
      body: payout, required: ['partyType', 'periodStart', 'periodEnd'] }),
  },
  '/admin/payouts': {
    get: operation('List payout records', { query: { ...range, ...page, ...csv,
      partyType: { ...str, enum: ['restaurant', 'rider'] }, status: { ...str, enum: ['pending', 'paid'] }, party: id } }),
  },
  '/admin/payouts/{payoutId}': {
    get: operation('One payout with the orders it covers', { path: 'payoutId' }),
  },
  '/admin/payouts/{payoutId}/mark-paid': {
    patch: operation('Mark a pending payout as paid', { path: 'payoutId',
      body: { reference: str, note: str } }),
  },
  '/admin/reports/sales': {
    get: operation('Delivered sales by day or restaurant', { query: { ...range, ...csv,
      groupBy: { ...str, enum: ['day', 'restaurant'], default: 'day' } } }),
  },
  '/admin/reports/cancellations': {
    get: operation('Cancelled and rejected orders by reason and by who did it', { query: { ...range, ...csv } }),
  },
  '/admin/reports/riders': {
    get: operation('Per-rider deliveries, earnings and cash in hand', { query: { ...range, ...csv } }),
  },
  '/admin/reviews': {
    get: operation('List reviews for moderation', { query: { ...page, restaurant: id,
      rating: { type: 'integer', minimum: 1, maximum: 5 },
      hidden: { type: 'boolean', description: 'Filter by hidden state' } } }),
  },
  '/admin/reviews/{id}/hide': {
    patch: operation('Hide a review and remove its rating from the averages', { path: 'id' }),
  },
  '/admin/reviews/{id}/unhide': {
    patch: operation('Restore a hidden review and add its rating back', { path: 'id' }),
  },
  '/admin/account-deletions': {
    get: operation('Customers who asked for account deletion, newest first', {
      result: 'Users with deleteRequestedAt and a reason. Handle manually (legal retention).',
    }),
  },
  '/admin/admins': {
    get: operation('List admins and pending admin invites (read-only team view)', {
      result: 'Admins with isSuperAdmin flags and unexpired pending invites.',
    }),
    post: operation('Invite an admin by email (super admin only; 7-day invite, consumed on real email OTP login)', {
      body: { email: str }, required: ['email'],
    }),
  },
  '/admin/admins/{userId}': {
    delete: operation('Remove admin access from a user (super admin only; cannot remove the super admin or yourself)', { path: 'userId' }),
  },
  '/admin/admin-invites/{inviteId}': {
    delete: operation('Cancel a pending admin invite (super admin only)', { path: 'inviteId' }),
  },
};
