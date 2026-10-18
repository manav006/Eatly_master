import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { ROLES } from '../../config/constants.js';
import { validateCouponSchema } from './schema.js';
import { validateCoupon } from './controller.js';

const router = Router();

router.use(authenticate);
router.use(requireRole(ROLES.CUSTOMER));

router.post('/validate', validate(validateCouponSchema), validateCoupon);

export default router;
