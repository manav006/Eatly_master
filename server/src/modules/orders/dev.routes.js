import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { ApiError } from '../../utils/ApiError.js';
import { orderParamsSchema } from './schema.js';
import { postDevAdvance } from './dev.controller.js';

// Development helper only. In production the route refuses every request.
function devOnly(req, res, next) {
  if (process.env.NODE_ENV === 'production') {
    return next(new ApiError(403, 'DEV_ONLY', 'This route is only available in development.'));
  }
  return next();
}

const router = Router();

router.use(devOnly);
router.post('/:orderId/advance', authenticate, validate(orderParamsSchema, 'params'), postDevAdvance);

export default router;
