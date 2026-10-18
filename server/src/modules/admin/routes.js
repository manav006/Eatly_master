import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { ROLES } from '../../config/constants.js';
import {
  listRestaurantsQuerySchema,
  approveRestaurantSchema,
  rejectRestaurantSchema,
} from './schema.js';
import {
  getRestaurants,
  getRestaurant,
  approveRestaurantController,
  rejectRestaurantController,
  suspendRestaurantController,
} from './controller.js';

const router = Router();

router.use(authenticate, requireRole(ROLES.ADMIN));

router.get('/restaurants', validate(listRestaurantsQuerySchema, 'query'), getRestaurants);
router.get('/restaurants/:restaurantId', getRestaurant);
router.patch('/restaurants/:restaurantId/approve', validate(approveRestaurantSchema), approveRestaurantController);
router.patch('/restaurants/:restaurantId/reject', validate(rejectRestaurantSchema), rejectRestaurantController);
router.patch('/restaurants/:restaurantId/suspend', suspendRestaurantController);

export default router;
