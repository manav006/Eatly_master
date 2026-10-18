import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { ROLES } from '../../config/constants.js';
import {
  orderParamsSchema,
  quoteSchema,
  createOrderSchema,
  listOrdersQuerySchema,
  cancelOrderSchema,
} from './schema.js';
import {
  postQuote,
  postOrder,
  getOrders,
  getOrderById,
  postOrderCancel,
} from './controller.js';

const router = Router();

router.use(authenticate);
router.use(requireRole(ROLES.CUSTOMER));

router.post('/quote', validate(quoteSchema), postQuote);
router.post('/', validate(createOrderSchema), postOrder);
router.get('/', validate(listOrdersQuerySchema, 'query'), getOrders);
router.get('/:orderId', validate(orderParamsSchema, 'params'), getOrderById);
router.post('/:orderId/cancel', validate(orderParamsSchema, 'params'), validate(cancelOrderSchema), postOrderCancel);

export default router;
