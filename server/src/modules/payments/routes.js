import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { ROLES } from '../../config/constants.js';
import { orderParamsSchema } from '../orders/schema.js';
import { verifyPaymentSchema } from './schema.js';
import { razorpayWebhook, verifyPayment } from './controller.js';

const router = Router();

router.post('/webhook/razorpay', razorpayWebhook);
router.post(
  '/:orderId/verify',
  authenticate,
  requireRole(ROLES.CUSTOMER),
  validate(orderParamsSchema, 'params'),
  validate(verifyPaymentSchema),
  verifyPayment
);

export default router;
