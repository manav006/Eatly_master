import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { ROLES } from '../../config/constants.js';
import {
  registerRestaurantSchema,
  updateRestaurantSchema,
  hoursPayloadSchema,
  documentsSchema,
} from './schema.js';
import {
  registerRestaurantController,
  getMyRestaurant,
  updateMyRestaurant,
  putMyHours,
  attachMyDocuments,
} from './controller.js';
import menuRoutes from '../menu/routes.js';

const router = Router();

router.post(
  '/register',
  authenticate,
  validate(registerRestaurantSchema),
  registerRestaurantController
);

// Any logged-in user may check: returns their restaurant or 404 when they have none.
// This lets a customer reach the registration wizard before their role is upgraded.
router.get('/me', authenticate, getMyRestaurant);

router.use(authenticate, requireRole(ROLES.RESTAURANT_OWNER));

router.patch('/me', validate(updateRestaurantSchema), updateMyRestaurant);
router.put('/hours', validate(hoursPayloadSchema), putMyHours);
router.post('/documents', validate(documentsSchema), attachMyDocuments);

router.use('/menu', menuRoutes);

export default router;
