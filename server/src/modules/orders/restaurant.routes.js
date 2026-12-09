import { Router } from 'express';
import { authenticate, requireRestaurantOwner } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  restaurantOrderParamsSchema,
  restaurantOrdersQuerySchema,
  acceptOrderSchema,
  rejectOrderSchema,
} from './restaurant.schema.js';
import {
  getOrders,
  getOrderById,
  postAccept,
  postReject,
  postPreparing,
  postReady,
} from './restaurant.controller.js';

const router = Router();

router.use(authenticate);
router.use(requireRestaurantOwner);

router.get('/', validate(restaurantOrdersQuerySchema, 'query'), getOrders);
router.get('/:orderId', validate(restaurantOrderParamsSchema, 'params'), getOrderById);
router.post(
  '/:orderId/accept',
  validate(restaurantOrderParamsSchema, 'params'),
  validate(acceptOrderSchema),
  postAccept
);
router.post(
  '/:orderId/reject',
  validate(restaurantOrderParamsSchema, 'params'),
  validate(rejectOrderSchema),
  postReject
);
router.post(
  '/:orderId/preparing',
  validate(restaurantOrderParamsSchema, 'params'),
  postPreparing
);
router.post('/:orderId/ready', validate(restaurantOrderParamsSchema, 'params'), postReady);

export default router;
