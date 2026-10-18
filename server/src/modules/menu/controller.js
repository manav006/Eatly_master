import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  listItems,
  createItem,
  updateItem,
  deleteItem,
} from './service.js';

export const getCategories = asyncHandler(async (req, res) => {
  const data = await listCategories(req.user);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const postCategory = asyncHandler(async (req, res) => {
  const data = await createCategory(req.user, req.body);
  res.status(201).json({ success: true, data, error: null, meta: null });
});

export const patchCategory = asyncHandler(async (req, res) => {
  const data = await updateCategory(req.user, req.params.categoryId, req.body);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const removeCategory = asyncHandler(async (req, res) => {
  const data = await deleteCategory(req.user, req.params.categoryId);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const getItems = asyncHandler(async (req, res) => {
  const data = await listItems(req.user, { category: req.query.category });
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const postItem = asyncHandler(async (req, res) => {
  const data = await createItem(req.user, req.body);
  res.status(201).json({ success: true, data, error: null, meta: null });
});

export const patchItem = asyncHandler(async (req, res) => {
  const data = await updateItem(req.user, req.params.itemId, req.body);
  res.status(200).json({ success: true, data, error: null, meta: null });
});

export const removeItem = asyncHandler(async (req, res) => {
  const data = await deleteItem(req.user, req.params.itemId);
  res.status(200).json({ success: true, data, error: null, meta: null });
});
