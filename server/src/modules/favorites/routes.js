import { Router } from 'express';
import { authenticate, requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { favoriteParamsSchema, favoritesQuerySchema } from './schema.js';
import { postFavorite, deleteFavorite, getFavorites } from './controller.js';

const router = Router();
router.use(authenticate, requireAuth);

router.get('/', validate(favoritesQuerySchema, 'query'), getFavorites);
router.post('/:restaurantId', validate(favoriteParamsSchema, 'params'), postFavorite);
router.delete('/:restaurantId', validate(favoriteParamsSchema, 'params'), deleteFavorite);

export default router;
