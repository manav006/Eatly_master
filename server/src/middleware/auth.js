import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/token.js';
import { adminAuthAcceptable } from '../config/env.js';
import { User } from '../modules/users/model.js';
import { RiderProfile } from '../modules/delivery/model.js';
import { Restaurant } from '../modules/restaurants/model.js';
import { ROLES } from '../config/constants.js';

function forbidden() {
  return new ApiError(403, 'FORBIDDEN', 'You do not have permission to do this.');
}

// The user is loaded from the database on every request, so blocking,
// admin grants/revokes and capability changes apply immediately.
export const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    throw new ApiError(401, 'AUTH_REQUIRED', 'Please log in to continue.');
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw new ApiError(401, 'INVALID_TOKEN', 'Your session has expired. Please log in again.');
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) {
    throw new ApiError(401, 'INVALID_TOKEN', 'Your session has expired. Please log in again.');
  }

  req.user = user;
  req.authMethod = payload.authMethod || 'fixed_otp';
  next();
});

// For public endpoints that show extra data to a logged-in caller (e.g.
// isFavorite on restaurant lists). A missing or invalid token is ignored.
export const optionalAuthenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next();

  try {
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub);
    if (user && user.isActive) {
      req.user = user;
      req.authMethod = payload.authMethod || 'fixed_otp';
    }
  } catch {
    // Treat a bad token as a guest; protected routes still reject it.
  }
  return next();
});

// Any active signed-in account (customer routes; everyone is a customer
// first, including riders and restaurant owners using the same login).
export const requireAuth = (req, res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'AUTH_REQUIRED', 'Please log in to continue.'));
  }
  return next();
};

// The caller must own a restaurant (resolved from the database, never from
// the client). The restaurant is attached as req.restaurant.
export const requireRestaurantOwner = asyncHandler(async (req, res, next) => {
  if (!req.user) {
    throw new ApiError(401, 'AUTH_REQUIRED', 'Please log in to continue.');
  }
  const restaurant = await Restaurant.findOne({ owner: req.user._id });
  if (!restaurant) throw forbidden();
  req.restaurant = restaurant;
  next();
});

// The caller must have a rider profile (approval is checked separately
// where needed, e.g. going online).
export const requireRider = asyncHandler(async (req, res, next) => {
  if (!req.user) {
    throw new ApiError(401, 'AUTH_REQUIRED', 'Please log in to continue.');
  }
  const profile = await RiderProfile.findOne({ user: req.user._id });
  if (!profile) throw forbidden();
  req.riderProfile = profile;
  next();
});

// Platform admins only, and only with a real-verified session (see
// adminAuthAcceptable in config/env.js).
export const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'AUTH_REQUIRED', 'Please log in to continue.'));
  }
  if (req.user.role !== ROLES.ADMIN) return next(forbidden());
  if (!adminAuthAcceptable(req.authMethod)) {
    return next(
      new ApiError(
        403,
        'ADMIN_REAL_LOGIN_REQUIRED',
        'Admin access needs a real verified login. Please sign in with an emailed or SMS code.'
      )
    );
  }
  return next();
};

export const requireSuperAdmin = (req, res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'AUTH_REQUIRED', 'Please log in to continue.'));
  }
  if (!req.user.isSuperAdmin || req.user.role !== ROLES.ADMIN) return next(forbidden());
  if (!adminAuthAcceptable(req.authMethod)) {
    return next(
      new ApiError(
        403,
        'ADMIN_REAL_LOGIN_REQUIRED',
        'Admin access needs a real verified login. Please sign in with an emailed or SMS code.'
      )
    );
  }
  return next();
};
