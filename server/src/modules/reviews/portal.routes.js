import { Router } from 'express';
import { authenticate, requireRestaurantOwner } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  restaurantReviewsQuerySchema,
  reviewParamsSchema,
  replyToReviewSchema,
} from './schema.js';
import { getPortalReviews, postReply } from './controller.js';

const router = Router();
router.use(authenticate, requireRestaurantOwner);

router.get('/', validate(restaurantReviewsQuerySchema, 'query'), getPortalReviews);
router.post('/:id/reply', validate(reviewParamsSchema, 'params'), validate(replyToReviewSchema), postReply);

export default router;
