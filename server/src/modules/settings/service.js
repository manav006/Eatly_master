import { Setting } from './model.js';

export const DEFAULT_SETTINGS = {
  serviceRadiusKm: 8,
  minOrder: 9900,
  defaultCommissionPct: 20,
  deliveryFeeBase: 2500,
  deliveryFeeBaseKm: 3,
  deliveryFeePerExtraKm: 800,
  freeDeliveryAbove: 0,
  platformFee: 500,
  acceptTimeoutMin: 3,
  riderSearchRadiusKm: 5,
  riderOfferTimeoutSec: 30,
  riderAlertMin: 5,
  riderBasePay: 2000,
  riderPerKm: 600,
  reviewWindowDays: 7,
};

export async function ensureDefaultSettings() {
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await Setting.updateOne({ key }, { $setOnInsert: { key, value } }, { upsert: true });
  }
}

export async function getSetting(key) {
  const doc = await Setting.findOne({ key }).lean();
  if (doc && doc.value !== undefined && doc.value !== null) return doc.value;
  if (Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, key)) return DEFAULT_SETTINGS[key];
  return null;
}

export async function getSettings(keys) {
  const values = Object.fromEntries(keys.map(key => [key, DEFAULT_SETTINGS[key]]));
  for (const row of await Setting.find({ key: { $in: keys } }).lean()) {
    values[row.key] = row.value ?? DEFAULT_SETTINGS[row.key];
  }
  return values;
}
