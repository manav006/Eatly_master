import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { assertNotProduction } from '../../utils/devGuard.js';
import { orderParamsSchema } from './schema.js';
import { postDevAdvance } from './dev.controller.js';

// Development helper only. The shared guard refuses every request in production.
function devOnly(req, res, next) {
  try {
    assertNotProduction('The dev order simulator');
    return next();
  } catch (error) {
    return next(error);
  }
}

const router = Router();

router.use(devOnly);
router.post('/:orderId/advance', authenticate, validate(orderParamsSchema, 'params'), postDevAdvance);

export default router;
