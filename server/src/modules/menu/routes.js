import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import {
  createCategorySchema,
  updateCategorySchema,
  createItemSchema,
  updateItemSchema,
} from './schema.js';
import {
  getCategories,
  postCategory,
  patchCategory,
  removeCategory,
  getItems,
  postItem,
  patchItem,
  removeItem,
} from './controller.js';

const router = Router();

router.get('/categories', getCategories);
router.post('/categories', validate(createCategorySchema), postCategory);
router.patch('/categories/:categoryId', validate(updateCategorySchema), patchCategory);
router.delete('/categories/:categoryId', removeCategory);

router.get('/items', getItems);
router.post('/items', validate(createItemSchema), postItem);
router.patch('/items/:itemId', validate(updateItemSchema), patchItem);
router.delete('/items/:itemId', removeItem);

export default router;
