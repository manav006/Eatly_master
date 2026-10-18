import { MenuItem } from '../menu/model.js';
import { ApiError } from '../../utils/ApiError.js';
import { round1 } from '../../utils/geo.js';
import { DEFAULT_GST_PCT } from '../../config/constants.js';

export async function resolveCartItems(cart) {
  const ids = [...new Set(cart.items.map((entry) => String(entry.menuItem)))];
  const docs = await MenuItem.find({ _id: { $in: ids }, deletedAt: null }).lean();
  const byId = new Map(docs.map((doc) => [String(doc._id), doc]));

  const lines = [];
  const unavailable = [];

  for (const entry of cart.items) {
    const doc = byId.get(String(entry.menuItem));
    if (!doc) {
      unavailable.push({ cartItemId: String(entry._id), name: 'A menu item' });
      continue;
    }
    if (doc.isAvailable === false) {
      unavailable.push({ cartItemId: String(entry._id), name: doc.name });
      continue;
    }

    let unitPrice = doc.price;
    let variantName = null;

    if (entry.variantId) {
      const variant = (doc.variants || []).find(
        (candidate) => String(candidate._id) === String(entry.variantId)
      );
      if (!variant || variant.isAvailable === false) {
        unavailable.push({ cartItemId: String(entry._id), name: doc.name });
        continue;
      }
      unitPrice = variant.price;
      variantName = variant.name;
    }

    const addons = [];
    let addonProblem = false;
    for (const addonId of entry.addons || []) {
      let found = null;
      for (const group of doc.addonGroups || []) {
        const match = (group.addons || []).find(
          (candidate) => String(candidate._id) === String(addonId)
        );
        if (match) {
          found = match;
          break;
        }
      }
      if (!found || found.isAvailable === false) {
        unavailable.push({ cartItemId: String(entry._id), name: doc.name });
        addonProblem = true;
        break;
      }
      addons.push({ id: String(found._id), name: found.name, price: found.price });
      unitPrice += found.price;
    }
    if (addonProblem) continue;

    lines.push({
      cartItemId: String(entry._id),
      menuItemId: String(doc._id),
      name: doc.name,
      isVeg: doc.isVeg,
      imageUrl: doc.imageUrl || null,
      variantId: entry.variantId ? String(entry.variantId) : null,
      variantName,
      addons,
      quantity: entry.quantity,
      note: entry.note || '',
      unitPrice,
      lineTotal: unitPrice * entry.quantity,
      gstPct: doc.gstPct ?? DEFAULT_GST_PCT,
    });
  }

  return { lines, unavailable };
}

export function requireUsableCart(resolved) {
  if (resolved.unavailable.length > 0) {
    const names = [...new Set(resolved.unavailable.map((entry) => entry.name))].join(', ');
    throw new ApiError(400, 'CART_ITEM_UNAVAILABLE', `${names} is no longer available.`);
  }
  if (resolved.lines.length === 0) {
    throw new ApiError(400, 'CART_EMPTY', 'Your cart is empty.');
  }
  return resolved.lines;
}

export function computeBill({ lines, restaurant, distanceKm, settings, discount = 0 }) {
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const taxable = Math.max(subtotal - discount, 0);

  const rawTax = lines.reduce(
    (sum, line) => sum + (line.lineTotal * (line.gstPct ?? DEFAULT_GST_PCT)) / 100,
    0
  );
  const taxes = subtotal > 0 ? Math.round(rawTax * (taxable / subtotal)) : 0;

  const packagingFee = restaurant.packagingFee || 0;
  const platformFee = settings.platformFee ?? 0;

  let deliveryFee = settings.deliveryFeeBase || 0;
  if (distanceKm != null) {
    const extraKm = Math.max(0, round1(distanceKm - (settings.deliveryFeeBaseKm || 0)));
    deliveryFee += Math.ceil(extraKm) * (settings.deliveryFeePerExtraKm || 0);
  }
  if ((settings.freeDeliveryAbove || 0) > 0 && subtotal >= settings.freeDeliveryAbove) {
    deliveryFee = 0;
  }

  const total = taxable + deliveryFee + packagingFee + platformFee + taxes;

  return { subtotal, discount, deliveryFee, packagingFee, platformFee, taxes, total };
}
