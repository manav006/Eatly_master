import { Cart } from './model.js';
import { MenuItem } from '../menu/model.js';
import { Restaurant } from '../restaurants/model.js';
import { ApiError } from '../../utils/ApiError.js';
import { resolveCartItems } from '../orders/pricing.js';

function toLineView(line) {
  return {
    id: line.cartItemId,
    menuItem: {
      id: line.menuItemId,
      name: line.name,
      isVeg: line.isVeg,
      imageUrl: line.imageUrl,
    },
    variant: line.variantId ? { id: line.variantId, name: line.variantName } : null,
    addons: line.addons,
    quantity: line.quantity,
    note: line.note,
    unitPrice: line.unitPrice,
    lineTotal: line.lineTotal,
  };
}

export async function getCartView(user) {
  const cart = await Cart.findOne({ user: user._id }).lean();
  if (!cart || cart.items.length === 0) return null;

  const { lines, unavailable } = await resolveCartItems(cart);
  const restaurant = await Restaurant.findById(cart.restaurant).lean();

  return {
    id: String(cart._id),
    restaurant: restaurant
      ? {
          id: String(restaurant._id),
          name: restaurant.name,
          isOpen: restaurant.isOpen,
          minOrder: restaurant.minOrder,
          packagingFee: restaurant.packagingFee,
          avgPrepTimeMin: restaurant.avgPrepTimeMin,
        }
      : null,
    items: lines.map(toLineView),
    unavailable,
    subtotal: lines.reduce((sum, line) => sum + line.lineTotal, 0),
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
  };
}

function sameConfiguration(entry, payload) {
  const entryAddons = [...(entry.addons || [])].map(String).sort();
  const payloadAddons = [...(payload.addons || [])].map(String).sort();
  return (
    String(entry.menuItem) === payload.menuItemId &&
    String(entry.variantId || '') === String(payload.variantId || '') &&
    entryAddons.length === payloadAddons.length &&
    entryAddons.every((addonId, index) => addonId === payloadAddons[index]) &&
    (entry.note || '') === (payload.note || '')
  );
}

export async function addItem(user, payload) {
  const item = await MenuItem.findOne({ _id: payload.menuItemId, deletedAt: null }).lean();
  if (!item) throw new ApiError(404, 'MENU_ITEM_NOT_FOUND', 'That menu item does not exist.');
  if (item.isAvailable === false) {
    throw new ApiError(400, 'ITEM_UNAVAILABLE', `${item.name} is currently out of stock.`);
  }
  if (String(item.restaurant) !== payload.restaurantId) {
    throw new ApiError(400, 'ITEM_RESTAURANT_MISMATCH', 'That item belongs to another restaurant.');
  }

  if (payload.variantId) {
    const variant = (item.variants || []).find(
      (candidate) => String(candidate._id) === String(payload.variantId)
    );
    if (!variant) throw new ApiError(400, 'VARIANT_NOT_FOUND', 'That size option does not exist.');
    if (variant.isAvailable === false) {
      throw new ApiError(400, 'VARIANT_UNAVAILABLE', `${variant.name} is unavailable right now.`);
    }
  }

  const validAddonIds = new Set();
  for (const group of item.addonGroups || []) {
    const selected = (payload.addons || []).filter((addonId) =>
      (group.addons || []).some((addon) => String(addon._id) === String(addonId))
    );
    for (const addon of group.addons || []) validAddonIds.add(String(addon._id));
    if (group.minSelect > 0 && selected.length < group.minSelect) {
      throw new ApiError(
        400,
        'ADDON_MIN_SELECT',
        `Pick at least ${group.minSelect} for ${group.name}.`
      );
    }
    if (selected.length > group.maxSelect) {
      throw new ApiError(
        400,
        'ADDON_MAX_SELECT',
        `You can pick up to ${group.maxSelect} for ${group.name}.`
      );
    }
  }
  for (const addonId of payload.addons || []) {
    if (!validAddonIds.has(String(addonId))) {
      throw new ApiError(400, 'ADDON_NOT_FOUND', 'One of the add-ons does not exist for that item.');
    }
  }

  let cart = await Cart.findOne({ user: user._id });
  if (cart && String(cart.restaurant) !== String(item.restaurant)) {
    const other = await Restaurant.findById(cart.restaurant).lean();
    throw new ApiError(
      409,
      'CART_RESTAURANT_MISMATCH',
      `Your cart has items from ${other ? other.name : 'another restaurant'}. Clear it to start a new cart.`
    );
  }

  if (!cart) {
    cart = new Cart({ user: user._id, restaurant: item.restaurant, items: [] });
  }

  const existing = cart.items.find((entry) => sameConfiguration(entry, payload));
  if (existing) {
    existing.quantity = Math.min(20, existing.quantity + payload.quantity);
  } else {
    cart.items.push({
      menuItem: payload.menuItemId,
      variantId: payload.variantId || null,
      addons: payload.addons || [],
      quantity: payload.quantity,
      note: payload.note || '',
    });
  }
  await cart.save();

  return getCartView(user);
}

export async function updateItem(user, cartItemId, payload) {
  const cart = await Cart.findOne({ user: user._id });
  if (!cart) throw new ApiError(404, 'CART_NOT_FOUND', 'Your cart is empty.');

  const entry = cart.items.id(cartItemId);
  if (!entry) throw new ApiError(404, 'CART_ITEM_NOT_FOUND', 'That item is not in your cart.');

  entry.quantity = payload.quantity;
  await cart.save();

  return getCartView(user);
}

export async function removeItem(user, cartItemId) {
  const cart = await Cart.findOne({ user: user._id });
  if (!cart) throw new ApiError(404, 'CART_NOT_FOUND', 'Your cart is empty.');

  const entry = cart.items.id(cartItemId);
  if (!entry) throw new ApiError(404, 'CART_ITEM_NOT_FOUND', 'That item is not in your cart.');

  entry.deleteOne();
  if (cart.items.length === 0) {
    await cart.deleteOne();
    return null;
  }
  await cart.save();

  return getCartView(user);
}

export async function clearCart(user) {
  await Cart.deleteOne({ user: user._id });
  return null;
}
