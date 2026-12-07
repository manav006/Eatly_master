import { ApiError } from '../../utils/ApiError.js';
import { Cart } from '../cart/model.js';
import { MenuItem } from '../menu/model.js';
import { Restaurant } from '../restaurants/model.js';
import { isOpenRightNow } from '../restaurants/discovery.service.js';
import { getCartView } from '../cart/service.js';
import { Order } from './model.js';

const REORDERABLE_STATUSES = ['DELIVERED', 'CANCELLED', 'REJECTED'];

function sameConfiguration(entry, candidate) {
  const entryAddons = [...(entry.addons || [])].map(String).sort();
  const candidateAddons = [...(candidate.addons || [])].map(String).sort();
  return (
    String(entry.menuItem) === String(candidate.menuItem) &&
    String(entry.variantId || '') === String(candidate.variantId || '') &&
    entryAddons.length === candidateAddons.length &&
    entryAddons.every((addon, index) => addon === candidateAddons[index])
  );
}

export async function reorderOrder(user, orderId, { replace = false } = {}) {
  const order = await Order.findOne({ _id: orderId, customer: user._id }).lean();
  if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');

  if (!REORDERABLE_STATUSES.includes(order.status)) {
    throw new ApiError(
      400,
      'REORDER_NOT_ALLOWED',
      'You can reorder only delivered, cancelled or rejected orders.'
    );
  }

  const restaurant = await Restaurant.findById(order.restaurant).lean();
  if (!restaurant || restaurant.status !== 'approved') {
    throw new ApiError(
      400,
      'RESTAURANT_UNAVAILABLE',
      'That restaurant is not available for orders right now.'
    );
  }

  const warnings = {
    skippedItems: [],
    changedPrices: [],
    restaurantClosed: !isOpenRightNow(restaurant),
  };

  const menuIds = [...new Set(order.items.map((item) => String(item.menuItem)))];
  const docs = await MenuItem.find({ _id: { $in: menuIds }, deletedAt: null }).lean();
  const byId = new Map(docs.map((doc) => [String(doc._id), doc]));

  const entries = [];
  for (const item of order.items) {
    const doc = byId.get(String(item.menuItem));
    if (!doc || doc.isAvailable === false) {
      warnings.skippedItems.push(item.name);
      continue;
    }

    // Re-resolve the variant and every add-on against the CURRENT menu. A
    // missing variant falls back to the base item; a missing add-on is dropped.
    let unitPrice = doc.price;
    let variantId = null;
    if (item.variantName) {
      const variant = (doc.variants || []).find(
        (candidate) => candidate.name === item.variantName && candidate.isAvailable !== false
      );
      if (variant) {
        variantId = variant._id;
        unitPrice = variant.price;
      }
    }

    const addonIds = [];
    for (const oldAddon of item.addons || []) {
      let found = null;
      for (const group of doc.addonGroups || []) {
        const match = (group.addons || []).find(
          (candidate) => candidate.name === oldAddon.name && candidate.isAvailable !== false
        );
        if (match) {
          found = match;
          break;
        }
      }
      if (found) {
        addonIds.push(found._id);
        unitPrice += found.price;
      }
    }

    if (unitPrice !== item.unitPrice) {
      warnings.changedPrices.push({
        name: item.name,
        oldPrice: item.unitPrice,
        newPrice: unitPrice,
      });
    }

    entries.push({
      menuItem: doc._id,
      variantId,
      addons: addonIds,
      quantity: Math.min(20, item.quantity || 1),
      note: '',
    });
  }

  let cart = await Cart.findOne({ user: user._id });
  if (cart && String(cart.restaurant) !== String(restaurant._id)) {
    if (!replace) {
      throw new ApiError(
        409,
        'CART_RESTAURANT_MISMATCH',
        `Your cart has items from another restaurant. Replace it to reorder from ${restaurant.name}.`
      );
    }
    await Cart.deleteOne({ _id: cart._id });
    cart = null;
  }

  if (entries.length > 0) {
    if (!cart) cart = new Cart({ user: user._id, restaurant: restaurant._id, items: [] });
    for (const entry of entries) {
      const existing = cart.items.find((line) => sameConfiguration(line, entry));
      if (existing) {
        existing.quantity = Math.min(20, existing.quantity + entry.quantity);
      } else {
        cart.items.push(entry);
      }
    }
    await cart.save();
  }

  return {
    cart: await getCartView(user),
    warnings,
  };
}
