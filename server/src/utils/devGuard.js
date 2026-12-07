import { ApiError } from '../utils/ApiError.js';

// Checked at call time (not import time) so tests can exercise production mode.
export function isProductionRuntime() {
  return process.env.NODE_ENV === 'production';
}

export function assertNotProduction(action = 'This action') {
  if (isProductionRuntime()) {
    throw new ApiError(403, 'DEV_ONLY', `${action} is only available in development.`);
  }
}

// For seed scripts: refuse to touch anything in production.
export function assertNonProductionScript(scriptName) {
  if (isProductionRuntime()) {
    throw new Error(
      `[${scriptName}] Refusing to run: NODE_ENV=production. Demo and seed scripts are development only.`
    );
  }
}

export function exitIfProduction(scriptName) {
  try {
    assertNonProductionScript(scriptName);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
