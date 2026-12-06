import { fractional, settingsLimits } from '../modules/admin/filters.js';
import { ORDER_STATUS, ROLES } from './constants.js';

const str = { type: 'string' };
const id = { ...str, pattern: '^[a-fA-F0-9]{24}$' };
const page = { page: { type: 'integer', minimum: 1, default: 1 },
  limit: { type: 'integer', minimum: 1, maximum: 50, default: 10 } };
const date = { ...str, description: 'Inclusive ISO timestamp or YYYY-MM-DD in India Standard Time.' };
const range = { from: date, to: date };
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
};
