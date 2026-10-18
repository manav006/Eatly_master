import { ApiError } from '../../utils/ApiError.js';
import { Restaurant } from '../restaurants/model.js';
import {
  serializeRestaurant,
  approveRestaurant,
  rejectRestaurant,
  suspendRestaurant,
} from '../restaurants/service.js';

export async function listRestaurants({ status, q, page, limit }) {
  const filter = {};
  if (status) filter.status = status;
  if (q) filter.name = { $regex: q, $options: 'i' };

  const [items, total] = await Promise.all([
    Restaurant.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Restaurant.countDocuments(filter),
  ]);

  return {
    items: items.map((item) => serializeRestaurant(item)),
    total,
    page,
    limit,
  };
}

async function findRestaurantOrThrow(id) {
  const restaurant = await Restaurant.findById(id);
  if (!restaurant) {
    throw new ApiError(404, 'RESTAURANT_NOT_FOUND', 'That restaurant does not exist.');
  }
  return restaurant;
}

export async function getRestaurantForAdmin(id) {
  const restaurant = await findRestaurantOrThrow(id);
  return serializeRestaurant(restaurant, { forAdmin: true });
}

export async function approve(id, commissionPct) {
  const restaurant = await findRestaurantOrThrow(id);
  await approveRestaurant(restaurant, commissionPct);
  return serializeRestaurant(restaurant, { forAdmin: true });
}

export async function reject(id, reason) {
  const restaurant = await findRestaurantOrThrow(id);
  await rejectRestaurant(restaurant, reason);
  return serializeRestaurant(restaurant, { forAdmin: true });
}

export async function suspend(id) {
  const restaurant = await findRestaurantOrThrow(id);
  await suspendRestaurant(restaurant);
  return serializeRestaurant(restaurant, { forAdmin: true });
}
