import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { listRestaurantsQuerySchema, approveRestaurantSchema, rejectRestaurantSchema,
  listRidersQuerySchema, rejectRiderSchema } from './schema.js';
import { getRestaurant, getRestaurants, getRider, getRiders } from './controller.js';
import { approve, reject, suspend, approveRider, rejectRider, blockRider } from './service.js';
import { id, dashboardQuery, ordersQuery, auditQuery, usersQuery, settingsBody,
  empty, commission, reassign } from './filters.js';
import { dashboard, orders, orderDetail, users, auditLogs } from './reporting.js';
import { cancel, reassignOrder, changeRestaurant, setUserActive, readSettings, updateSettings } from './operations.js';
import { audited } from './transaction.js';

const router = Router();
router.use(authenticate, requireRole('admin'));
for (const name of ['id', 'restaurantId', 'riderId']) {
  router.param(name, validate(z.object({ [name]: id }), 'params'));
}

function response(res, data, meta = null) {
  res.json({ success: true, data, error: null, meta });
}
function list(service) {
  return asyncHandler(async (req, res) => {
    const { data, meta } = await service(req.query);
    response(res, data, meta);
  });
}
function write(type, action, service) {
  return asyncHandler(async (req, res) => response(res, await audited(req, type, action, () => service(req))));
}
router.get('/dashboard', validate(dashboardQuery, 'query'), asyncHandler(async (req, res) => response(res, await dashboard(req.query))));
router.get('/orders', validate(ordersQuery, 'query'), list(orders));
router.get('/orders/:id', asyncHandler(async (req, res) => response(res, await orderDetail(req.params.id))));
router.post('/orders/:id/cancel', validate(z.object({ reason: z.string().trim().min(1).max(300) }).strict()), write('order', 'cancel', req => cancel(req.params.id, req.body.reason)));
router.post('/orders/:id/reassign-rider', validate(reassign), write('order', 'reassign-rider', req => reassignOrder(req.params.id, req.body.riderId)));
router.get('/audit-logs', validate(auditQuery, 'query'), list(auditLogs));
router.get('/users', validate(usersQuery, 'query'), list(users));
router.patch('/users/:id/block', validate(empty), write('user', 'block', req => setUserActive(req.params.id, false)));
router.patch('/users/:id/unblock', validate(empty), write('user', 'unblock', req => setUserActive(req.params.id, true)));
router.get('/settings', asyncHandler(async (req, res) => response(res, await readSettings())));
router.put('/settings', validate(settingsBody), write('settings', 'update', req => updateSettings(req.body)));

router.get('/restaurants', validate(listRestaurantsQuerySchema, 'query'), getRestaurants);
router.get('/restaurants/:restaurantId', getRestaurant);
router.patch('/restaurants/:restaurantId/commission', validate(commission), write('restaurant', 'commission',
  req => changeRestaurant(req.params.restaurantId, req.body.commissionPct)));
router.patch('/restaurants/:restaurantId/unsuspend', validate(empty), write('restaurant', 'unsuspend',
  req => changeRestaurant(req.params.restaurantId)));
router.patch('/restaurants/:restaurantId/approve', validate(approveRestaurantSchema), write('restaurant', 'approve',
  async req => ({ data: await approve(req.params.restaurantId, req.body.commissionPct) })));
router.patch('/restaurants/:restaurantId/reject', validate(rejectRestaurantSchema), write('restaurant', 'reject',
  async req => ({ data: await reject(req.params.restaurantId, req.body.reason) })));
router.patch('/restaurants/:restaurantId/suspend', validate(empty), write('restaurant', 'suspend',
  async req => ({ data: await suspend(req.params.restaurantId) })));

router.get('/riders', validate(listRidersQuerySchema, 'query'), getRiders);
router.get('/riders/:riderId', getRider);
router.patch('/riders/:riderId/approve', validate(empty), write('rider', 'approve',
  async req => ({ data: await approveRider(req.params.riderId) })));
router.patch('/riders/:riderId/reject', validate(rejectRiderSchema), write('rider', 'reject',
  async req => ({ data: await rejectRider(req.params.riderId, req.body.reason) })));
router.patch('/riders/:riderId/block', validate(empty), write('rider', 'block',
  async req => ({ data: await blockRider(req.params.riderId) })));
export default router;
