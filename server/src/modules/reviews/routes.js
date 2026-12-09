import { Router } from 'express';
import { authenticate, requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  orderReviewParamsSchema,
  createReviewSchema,
  restaurantReviewsParamsSchema,
  restaurantReviewsQuerySchema,
} from './schema.js';
import { postOrderReview, getRestaurantReviews } from './controller.js';

const router = Router();

router.post(
  '/orders/:orderId/review',
  authenticate,
  requireAuth,
  validate(orderReviewParamsSchema, 'params'),
  validate(createReviewSchema),
  postOrderReview
);

router.get(
  '/restaurants/:restaurantId/reviews',
  validate(restaurantReviewsParamsSchema, 'params'),
  validate(restaurantReviewsQuerySchema, 'query'),
  getRestaurantReviews
);

export default router;
