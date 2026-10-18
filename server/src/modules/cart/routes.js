import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { ROLES } from '../../config/constants.js';
import { addItemSchema, updateCartItemSchema, cartItemParamsSchema } from './schema.js';
import { getCart, addCartItem, patchCartItem, deleteCartItem, purgeCart } from './controller.js';

const router = Router();

router.use(authenticate);
router.use(requireRole(ROLES.CUSTOMER));

router.get('/', getCart);
router.post('/items', validate(addItemSchema), addCartItem);
router.patch('/items/:cartItemId', validate(cartItemParamsSchema, 'params'), validate(updateCartItemSchema), patchCartItem);
router.delete('/items/:cartItemId', validate(cartItemParamsSchema, 'params'), deleteCartItem);
router.post('/clear', purgeCart);

export default router;
