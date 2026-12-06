import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { ROLES } from '../../config/constants.js';
import {
  listRestaurantsQuerySchema,
  approveRestaurantSchema,
  rejectRestaurantSchema,
  listRidersQuerySchema,
  rejectRiderSchema,
} from './schema.js';
import {
  getRestaurants,
  getRestaurant,
  approveRestaurantController,
  rejectRestaurantController,
  suspendRestaurantController,
  getRiders,
  getRider,
  approveRiderController,
  rejectRiderController,
  blockRiderController,
} from './controller.js';

const router = Router();

router.use(authenticate, requireRole(ROLES.ADMIN));

router.get('/restaurants', validate(listRestaurantsQuerySchema, 'query'), getRestaurants);
router.get('/restaurants/:restaurantId', getRestaurant);
router.patch('/restaurants/:restaurantId/approve', validate(approveRestaurantSchema), approveRestaurantController);
router.patch('/restaurants/:restaurantId/reject', validate(rejectRestaurantSchema), rejectRestaurantController);
router.patch('/restaurants/:restaurantId/suspend', suspendRestaurantController);

router.get('/riders', validate(listRidersQuerySchema, 'query'), getRiders);
router.get('/riders/:riderId', getRider);
router.patch('/riders/:riderId/approve', approveRiderController);
router.patch('/riders/:riderId/reject', validate(rejectRiderSchema), rejectRiderController);
router.patch('/riders/:riderId/block', blockRiderController);

export default router;
