import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireAdmin, requireSuperAdmin } from '../../middleware/auth.js';
import { emailSchema } from '../auth/schema.js';
import { listTeam, inviteAdmin, removeAdmin, cancelInvite } from './team.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { listRestaurantsQuerySchema, approveRestaurantSchema, rejectRestaurantSchema,
  listRidersQuerySchema, rejectRiderSchema } from './schema.js';
import { getRestaurant, getRestaurants, getRider, getRiders } from './controller.js';
import { approve, reject, suspend, approveRider, rejectRider, blockRider } from './service.js';
import { id, dashboardQuery, ordersQuery, auditQuery, usersQuery, settingsBody,
  empty, commission, reassign, couponsQuery, couponBody, couponPatch, bannersQuery,
  bannerBody, bannerPatch, cashDepositBody, payoutGenerate, payoutsQuery, markPaidBody,
  salesReportQuery, cancellationsReportQuery, ridersReportQuery } from './filters.js';
import { dashboard, orders, orderDetail, users, auditLogs } from './reporting.js';
import { cancel, reassignOrder, changeRestaurant, setUserActive, readSettings, updateSettings } from './operations.js';
import { listCoupons, getCoupon, createCoupon, updateCoupon, deleteCoupon } from './coupons.js';
import { listBanners, getBanner, createBanner, updateBanner, deleteBanner } from './banners.js';
import { depositCash, cashLedger } from './cash.js';
import { generatePayouts, listPayouts, getPayout, markPayoutPaid } from './payouts.js';
import { salesReport, cancellationsReport, ridersReport } from './reports.js';
import { adminReviewsQuerySchema } from '../reviews/schema.js';
import { adminListReviews, setReviewHidden } from '../reviews/service.js';
import { accountDeletions } from './deletions.js';
import { audited } from './transaction.js';
import { toCsv } from '../../utils/csv.js';

const router = Router();
router.use(authenticate, requireAdmin);
for (const name of ['id', 'restaurantId', 'riderId', 'couponId', 'bannerId', 'payoutId', 'userId', 'inviteId']) {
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
function one(service) {
  return asyncHandler(async (req, res) =>
    response(res, (await service(Object.values(req.params)[0])).data));
}
// JSON by default; ?format=csv downloads the rows as a CSV file.
function file(service) {
  return asyncHandler(async (req, res) => {
    const { data, meta = null, csv } = await service(req.query);
    if (req.query.format === 'csv') {
      res.attachment('eatly-report.csv');
      res.type('text/csv').send(toCsv(csv));
      return;
    }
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
router.get('/account-deletions', list(accountDeletions));
router.get('/users', validate(usersQuery, 'query'), list(users));
router.patch('/users/:id/block', validate(empty), write('user', 'block', req => setUserActive(req.params.id, false)));
router.patch('/users/:id/unblock', validate(empty), write('user', 'unblock', req => setUserActive(req.params.id, true)));
router.get('/settings', asyncHandler(async (req, res) => response(res, await readSettings())));
router.put('/settings', validate(settingsBody), write('settings', 'update', req => updateSettings(req.body)));

// Reviews moderation - hiding a review removes it from the public list and
// adjusts the restaurant/rider rating aggregates.
router.get('/reviews', validate(adminReviewsQuerySchema, 'query'), list(adminListReviews));
router.patch('/reviews/:id/hide', validate(empty), write('review', 'hide',
  req => setReviewHidden(req.params.id, true, req.user._id)));
router.patch('/reviews/:id/unhide', validate(empty), write('review', 'unhide',
  req => setReviewHidden(req.params.id, false, req.user._id)));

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
router.post('/riders/:riderId/cash-deposit', validate(cashDepositBody), write('rider', 'cash-deposit',
  req => depositCash(req.params.riderId, req.body, req.user._id)));
router.get('/riders/:riderId/cash-ledger', one(cashLedger));

// Coupons - a used coupon is deactivated instead of deleted.
router.get('/coupons', validate(couponsQuery, 'query'), list(listCoupons));
router.post('/coupons', validate(couponBody), write('coupon', 'create', req => createCoupon(req.body)));
router.get('/coupons/:couponId', one(getCoupon));
router.patch('/coupons/:couponId', validate(couponPatch), write('coupon', 'update',
  req => updateCoupon(req.params.couponId, req.body)));
router.delete('/coupons/:couponId', write('coupon', 'delete', req => deleteCoupon(req.params.couponId)));

// Banners - upload the image first with POST /uploads/image, then save its URL here.
router.get('/banners', validate(bannersQuery, 'query'), list(listBanners));
router.post('/banners', validate(bannerBody), write('banner', 'create', req => createBanner(req.body)));
router.get('/banners/:bannerId', one(getBanner));
router.patch('/banners/:bannerId', validate(bannerPatch), write('banner', 'update',
  req => updateBanner(req.params.bannerId, req.body)));
router.delete('/banners/:bannerId', write('banner', 'delete', req => deleteBanner(req.params.bannerId)));

// Payouts - bookkeeping records only; the admin pays people outside the app.
router.post('/payouts/generate', validate(payoutGenerate), write('payout', 'generate',
  req => generatePayouts(req.body, req.user._id)));
router.get('/payouts', validate(payoutsQuery, 'query'), file(listPayouts));
router.get('/payouts/:payoutId', one(getPayout));
router.patch('/payouts/:payoutId/mark-paid', validate(markPaidBody), write('payout', 'mark-paid',
  req => markPayoutPaid(req.params.payoutId, req.body)));

// Admin team - listing for all admins; changes are super-admin only.
router.get('/admins', asyncHandler(async (req, res) => response(res, await listTeam())));
router.post('/admins', requireSuperAdmin, validate(z.object({ email: emailSchema })), write('admin', 'invite',
  req => inviteAdmin(req.user, req.body.email)));
router.delete('/admins/:userId', requireSuperAdmin, write('admin', 'remove',
  req => removeAdmin(req.user, req.params.userId)));
router.delete('/admin-invites/:inviteId', requireSuperAdmin, write('admin', 'cancel-invite',
  req => cancelInvite(req.user, req.params.inviteId)));

// Reports - add ?format=csv to download.
router.get('/reports/sales', validate(salesReportQuery, 'query'), file(salesReport));
router.get('/reports/cancellations', validate(cancellationsReportQuery, 'query'), file(cancellationsReport));
router.get('/reports/riders', validate(ridersReportQuery, 'query'), file(ridersReport));
export default router;
