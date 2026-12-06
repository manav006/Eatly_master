import { ApiError } from '../../utils/ApiError.js';
import { RIDER_KYC_STATUS } from '../../config/constants.js';
import { Restaurant } from '../restaurants/model.js';
import { RiderProfile } from '../delivery/model.js';
import { serializeRiderProfile } from '../delivery/rider.service.js';
import {
  serializeRestaurant,
  approveRestaurant,
  rejectRestaurant,
  suspendRestaurant,
} from '../restaurants/service.js';

import { literalSearch } from './filters.js';
import { getSetting } from '../settings/service.js';

export async function listRestaurants({ status, q, page, limit }) {
  const filter = {};
  if (status) filter.status = status;
  if (q) filter.name = literalSearch(q);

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
  await approveRestaurant(restaurant, commissionPct ?? await getSetting('defaultCommissionPct'));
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

// ---- Riders ----

export async function listRiders({ status, page, limit }) {
  const filter = {};
  if (status) filter.kycStatus = status;

  const [items, total] = await Promise.all([
    RiderProfile.find(filter)
      .populate('user', 'name phone email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    RiderProfile.countDocuments(filter),
  ]);

  return {
    items: items.map((item) => serializeRiderProfile(item, null, { forAdmin: true })),
    total,
    page,
    limit,
  };
}

async function findRiderOrThrow(id) {
  const rider = await RiderProfile.findById(id).populate('user', 'name phone email');
  if (!rider) {
    throw new ApiError(404, 'RIDER_NOT_FOUND', 'That delivery partner does not exist.');
  }
  return rider;
}

export async function getRiderForAdmin(id) {
  const rider = await findRiderOrThrow(id);
  return serializeRiderProfile(rider, null, { forAdmin: true });
}

export async function approveRider(id) {
  const rider = await findRiderOrThrow(id);
  rider.kycStatus = RIDER_KYC_STATUS.APPROVED;
  rider.rejectReason = '';
  rider.kycDocs.forEach((doc) => {
    doc.verified = true;
  });
  await rider.save();
  return serializeRiderProfile(rider, null, { forAdmin: true });
}

export async function rejectRider(id, reason) {
  const rider = await findRiderOrThrow(id);
  rider.kycStatus = RIDER_KYC_STATUS.REJECTED;
  rider.rejectReason = reason;
  rider.isOnline = false;
  await rider.save();
  return serializeRiderProfile(rider, null, { forAdmin: true });
}

export async function blockRider(id) {
  const rider = await findRiderOrThrow(id);
  rider.kycStatus = RIDER_KYC_STATUS.BLOCKED;
  rider.isOnline = false;
  await rider.save();
  return serializeRiderProfile(rider, null, { forAdmin: true });
}
