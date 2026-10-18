import { ApiError } from '../../utils/ApiError.js';
import { Restaurant } from '../restaurants/model.js';
import { MenuCategory, MenuItem } from './model.js';

async function ownedRestaurant(user) {
  const restaurant = await Restaurant.findOne({ owner: user._id });
  if (!restaurant) {
    throw new ApiError(404, 'RESTAURANT_NOT_FOUND', 'You have not registered a restaurant yet.');
  }
  return restaurant;
}

async function ownedItem(restaurantId, itemId) {
  const item = await MenuItem.findOne({ _id: itemId, restaurant: restaurantId, deletedAt: null });
  if (!item) {
    throw new ApiError(404, 'ITEM_NOT_FOUND', 'That menu item does not exist.');
  }
  return item;
}

export function serializeCategory(category) {
  return {
    id: category._id,
    name: category.name,
    sortOrder: category.sortOrder,
    isActive: category.isActive,
    createdAt: category.createdAt,
  };
}

export function serializeItem(item) {
  return {
    id: item._id,
    restaurant: item.restaurant,
    category: item.category,
    name: item.name,
    description: item.description,
    price: item.price,
    imageUrl: item.imageUrl,
    isVeg: item.isVeg,
    isAvailable: item.isAvailable,
    isBestseller: item.isBestseller,
    gstPct: item.gstPct,
    sortOrder: item.sortOrder,
    variants: item.variants,
    addonGroups: item.addonGroups,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

export async function listCategories(user) {
  const restaurant = await ownedRestaurant(user);
  const categories = await MenuCategory.find({ restaurant: restaurant._id }).sort({ sortOrder: 1, createdAt: 1 });
  return categories.map(serializeCategory);
}

export async function createCategory(user, payload) {
  const restaurant = await ownedRestaurant(user);
  const category = await MenuCategory.create({ ...payload, restaurant: restaurant._id });
  return serializeCategory(category);
}

export async function updateCategory(user, categoryId, patch) {
  const restaurant = await ownedRestaurant(user);
  const category = await MenuCategory.findOne({ _id: categoryId, restaurant: restaurant._id });
  if (!category) {
    throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'That category does not exist.');
  }
  Object.assign(category, patch);
  await category.save();
  return serializeCategory(category);
}

export async function deleteCategory(user, categoryId) {
  const restaurant = await ownedRestaurant(user);
  const category = await MenuCategory.findOne({ _id: categoryId, restaurant: restaurant._id });
  if (!category) {
    throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'That category does not exist.');
  }
  const itemCount = await MenuItem.countDocuments({ category: category._id, deletedAt: null });
  if (itemCount > 0) {
    throw new ApiError(
      400,
      'CATEGORY_NOT_EMPTY',
      'This category still has menu items. Move or delete them first.'
    );
  }
  await category.deleteOne();
  return { deleted: true, id: categoryId };
}

export async function listItems(user, { category } = {}) {
  const restaurant = await ownedRestaurant(user);
  const filter = { restaurant: restaurant._id, deletedAt: null };
  if (category) filter.category = category;
  const items = await MenuItem.find(filter).sort({ sortOrder: 1, createdAt: 1 });
  return items.map(serializeItem);
}

export async function createItem(user, payload) {
  const restaurant = await ownedRestaurant(user);
  const category = await MenuCategory.findOne({ _id: payload.category, restaurant: restaurant._id });
  if (!category) {
    throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'Choose one of your own categories.');
  }
  const item = await MenuItem.create({ ...payload, restaurant: restaurant._id });
  return serializeItem(item);
}

export async function updateItem(user, itemId, patch) {
  const restaurant = await ownedRestaurant(user);
  const item = await ownedItem(restaurant._id, itemId);

  if (patch.category !== undefined) {
    const category = await MenuCategory.findOne({ _id: patch.category, restaurant: restaurant._id });
    if (!category) {
      throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'Choose one of your own categories.');
    }
  }

  Object.assign(item, patch);
  await item.save();
  return serializeItem(item);
}

export async function deleteItem(user, itemId) {
  const restaurant = await ownedRestaurant(user);
  const item = await ownedItem(restaurant._id, itemId);
  item.deletedAt = new Date();
  item.isAvailable = false;
  await item.save();
  return { deleted: true, id: itemId };
}
