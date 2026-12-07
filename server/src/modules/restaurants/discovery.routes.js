import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { optionalAuthenticate } from '../../middleware/auth.js';
import {
  restaurantListQuerySchema,
  restaurantDetailQuerySchema,
  searchQuerySchema,
  homeQuerySchema,
} from './discovery.schema.js';
import {
  listRestaurants,
  getRestaurantDetailsController,
  getRestaurantMenuController,
  searchController,
  getHomeFeedController,
} from './discovery.controller.js';

const router = Router();

router.get(
  '/restaurants',
  optionalAuthenticate,
  validate(restaurantListQuerySchema, 'query'),
  listRestaurants
);
router.get(
  '/restaurants/:id',
  optionalAuthenticate,
  validate(restaurantDetailQuerySchema, 'query'),
  getRestaurantDetailsController
);
router.get('/restaurants/:id/menu', getRestaurantMenuController);
router.get('/search', validate(searchQuerySchema, 'query'), searchController);
router.get('/home', validate(homeQuerySchema, 'query'), getHomeFeedController);

export default router;
