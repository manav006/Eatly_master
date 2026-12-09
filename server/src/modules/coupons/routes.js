import { Router } from 'express';
import { authenticate, requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { validateCouponSchema } from './schema.js';
import { validateCoupon } from './controller.js';

const router = Router();

router.use(authenticate);
router.use(requireAuth);

router.post('/validate', validate(validateCouponSchema), validateCoupon);

export default router;
