import mongoose from 'mongoose';
import { isProduction } from './env.js';
import { logger } from '../utils/logger.js';

function keyOf(indexKeys) {
  return Object.entries(indexKeys)
    .map(([field, direction]) => `${field}:${direction}`)
    .join(',');
}

// Compares every model's schema indexes with the indexes in MongoDB. In
// production autoIndex is off, so a missing index must be fixed before launch
// with `npm run sync-indexes`.
export async function checkRequiredIndexes({ failOnMissing = isProduction } = {}) {
  const missing = [];

  for (const name of mongoose.modelNames()) {
    const model = mongoose.model(name);
    const expected = new Set(model.schema.indexes().map(([keys]) => keyOf(keys)));
    if (expected.size === 0) continue;

    const actual = new Set(
      (await model.collection.indexes().catch(() => [])).map((index) => keyOf(index.key))
    );
    for (const key of expected) {
      if (!actual.has(key)) missing.push(`${model.collection.collectionName}: ${key}`);
    }
  }

  if (missing.length > 0) {
    if (failOnMissing) {
      throw new Error(
        `Missing MongoDB indexes:\n- ${missing.join('\n- ')}\nRun "npm run sync-indexes" once, then restart the API.`
      );
    }
    logger.warn('Some MongoDB indexes are missing (development will create them automatically).', {
      missing,
    });
  }

  return missing;
}

export async function syncAllIndexes() {
  const results = [];
  for (const name of mongoose.modelNames()) {
    const model = mongoose.model(name);
    await model.syncIndexes();
    results.push(model.collection.collectionName);
  }
  return results;
}
