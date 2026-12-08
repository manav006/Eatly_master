import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { locationLimiter } from '../../middleware/rateLimit.js';
import { ROLES } from '../../config/constants.js';
import {
  registerRiderSchema,
  kycSchema,
  riderStatusSchema,
  riderLocationSchema,
  riderIdParamsSchema,
  listDeliveriesQuerySchema,
  deliveredSchema,
} from './rider.schema.js';
import {
  postRegister,
  postKyc,
  getMe,
  patchStatus,
  postLocation,
  getOffers,
  postAcceptOffer,
  postDeclineOffer,
  getActive,
  getDeliveries,
  postReached,
  postPickedUp,
  postDelivered,
  getEarnings,
} from './rider.controller.js';

const router = Router();

// Any logged-in user may register; the role is upgraded to rider by the service.
router.post('/register', authenticate, validate(registerRiderSchema), postRegister);

// Any logged-in user may check: returns their rider profile or 404. This lets
// a customer reach the registration wizard before their role is upgraded.
router.get('/me', authenticate, getMe);

router.use(authenticate, requireRole(ROLES.RIDER));

router.post('/kyc', validate(kycSchema), postKyc);
router.patch('/status', validate(riderStatusSchema), patchStatus);
router.post('/location', locationLimiter, validate(riderLocationSchema), postLocation);

router.get('/offers', getOffers);
router.post('/offers/:deliveryId/accept', validate(riderIdParamsSchema, 'params'), postAcceptOffer);
router.post('/offers/:deliveryId/decline', validate(riderIdParamsSchema, 'params'), postDeclineOffer);

router.get('/deliveries/active', getActive);
router.get('/deliveries', validate(listDeliveriesQuerySchema, 'query'), getDeliveries);
router.post('/deliveries/:deliveryId/reached', validate(riderIdParamsSchema, 'params'), postReached);
router.post('/deliveries/:deliveryId/picked-up', validate(riderIdParamsSchema, 'params'), postPickedUp);
router.post(
  '/deliveries/:deliveryId/delivered',
  validate(riderIdParamsSchema, 'params'),
  validate(deliveredSchema),
  postDelivered
);

router.get('/earnings', getEarnings);

export default router;
