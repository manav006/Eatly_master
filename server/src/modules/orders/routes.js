import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { orderLimiter } from '../../middleware/rateLimit.js';
import { ROLES } from '../../config/constants.js';
import {
  orderParamsSchema,
  quoteSchema,
  createOrderSchema,
  listOrdersQuerySchema,
  cancelOrderSchema,
  reorderSchema,
} from './schema.js';
import {
  postQuote,
  postOrder,
  getOrders,
  getOrderById,
  postOrderCancel,
  postReorder,
} from './controller.js';

const router = Router();

router.use(authenticate);
router.use(requireRole(ROLES.CUSTOMER));

router.post('/quote', validate(quoteSchema), postQuote);
router.post('/', orderLimiter, validate(createOrderSchema), postOrder);
router.get('/', validate(listOrdersQuerySchema, 'query'), getOrders);
router.get('/:orderId', validate(orderParamsSchema, 'params'), getOrderById);
router.post('/:orderId/cancel', validate(orderParamsSchema, 'params'), validate(cancelOrderSchema), postOrderCancel);
router.post('/:orderId/reorder', validate(orderParamsSchema, 'params'), validate(reorderSchema), postReorder);

export default router;
