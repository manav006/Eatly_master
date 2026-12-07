import mongoose from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { haversineKm, round1 } from '../../utils/geo.js';
import { RESTAURANT_STATUS } from '../../config/constants.js';
import { User } from '../users/model.js';
import { Restaurant } from '../restaurants/model.js';
import { toRestaurantView } from '../restaurants/discovery.service.js';

export async function addFavorite(user, restaurantId) {
  if (!mongoose.isValidObjectId(restaurantId)) {
    throw new ApiError(404, 'RESTAURANT_NOT_FOUND', 'That restaurant does not exist.');
  }
  const restaurant = await Restaurant.findOne({
    _id: restaurantId,
    status: RESTAURANT_STATUS.APPROVED,
  }).select('_id');
  if (!restaurant) {
    throw new ApiError(404, 'RESTAURANT_NOT_FOUND', 'That restaurant does not exist.');
  }

  await User.updateOne({ _id: user._id }, { $addToSet: { favorites: restaurant._id } });
  return { restaurantId: String(restaurant._id), isFavorite: true };
}

export async function removeFavorite(user, restaurantId) {
  if (!mongoose.isValidObjectId(restaurantId)) {
    throw new ApiError(404, 'RESTAURANT_NOT_FOUND', 'That restaurant does not exist.');
  }
  await User.updateOne({ _id: user._id }, { $pull: { favorites: restaurantId } });
  return { restaurantId: String(restaurantId), isFavorite: false };
}

export async function listFavorites(user, { lat, lng } = {}) {
  const fresh = await User.findById(user._id).select('favorites').lean();
  const ids = (fresh?.favorites || []).map(String);
  if (ids.length === 0) return { items: [] };

  const restaurants = await Restaurant.find({
    _id: { $in: ids },
    status: RESTAURANT_STATUS.APPROVED,
  }).lean();

  const hasLocation = lat !== undefined && lng !== undefined;
  const items = restaurants.map((restaurant) => {
    const distanceKm = hasLocation
      ? round1(haversineKm([lng, lat], restaurant.location.coordinates))
      : null;
    return {
      ...toRestaurantView(restaurant, { distanceKm }),
      isFavorite: true,
    };
  });

  items.sort((a, b) =>
    hasLocation ? a.distanceKm - b.distanceKm : a.name.localeCompare(b.name)
  );
  return { items };
}
