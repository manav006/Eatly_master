import { Setting } from './model.js';

export const DEFAULT_SETTINGS = {
  serviceRadiusKm: 8,
  minOrder: 9900,
  defaultCommissionPct: 20,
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
