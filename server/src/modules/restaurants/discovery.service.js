import mongoose from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { RESTAURANT_STATUS } from '../../config/constants.js';
import { haversineKm, round1 } from '../../utils/geo.js';
import { getSetting } from '../settings/service.js';
import { Restaurant } from './model.js';
import { MenuCategory, MenuItem } from '../menu/model.js';
import { Banner } from '../banners/model.js';
import { User } from '../users/model.js';

const AVG_TRAVEL_SPEED_KMH = 20;
const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseTime(value) {
  const [hours, minutes] = String(value || '00:00').split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
}

export function isOpenRightNow(restaurant, now = new Date()) {
  if (!restaurant.isOpen) return false;
  const today = DAY_NAMES[now.getDay()];
  const hours = (restaurant.hours || []).find((entry) => entry.day === today);
  if (!hours) return true;
  if (hours.isClosed) return false;
  const minutes = now.getHours() * 60 + now.getMinutes();
  const open = parseTime(hours.open);
  const close = parseTime(hours.close);
  if (open === close) return true;
  if (open < close) return minutes >= open && minutes < close;
  return minutes >= open || minutes < close;
}

function toEtaMinutes(avgPrepTimeMin, distanceKm) {
  const travelMin = (distanceKm / AVG_TRAVEL_SPEED_KMH) * 60;
  return Math.round((avgPrepTimeMin || 0) + travelMin);
}

export function toRestaurantView(plain, { distanceKm = null, now = new Date() } = {}) {
  return {
    id: plain._id,
    name: plain.name,
    slug: plain.slug,
    description: plain.description,
    address: plain.address,
    location: plain.location,
    cuisines: plain.cuisines,
    costForTwo: plain.costForTwo,
    isVegOnly: plain.isVegOnly,
    logoUrl: plain.logoUrl,
    coverUrl: plain.coverUrl,
    avgPrepTimeMin: plain.avgPrepTimeMin,
    packagingFee: plain.packagingFee,
    minOrder: plain.minOrder,
    ratingAvg: plain.ratingAvg,
    ratingCount: plain.ratingCount,
    hours: plain.hours,
    distanceKm,
    etaMinutes: distanceKm === null ? null : toEtaMinutes(plain.avgPrepTimeMin, distanceKm),
    isOpen: isOpenRightNow(plain, now),
  };
}

function requireObjectId(value, message) {
  if (!mongoose.isValidObjectId(value)) {
    throw new ApiError(404, 'RESTAURANT_NOT_FOUND', message);
  }
}

async function nearbyApprovedDocs(lat, lng, extraMatch = {}) {
  const radiusKm = Number(await getSetting('serviceRadiusKm')) || 8;
  const docs = await Restaurant.aggregate([
    {
      $geoNear: {
        near: { type: 'Point', coordinates: [lng, lat] },
        distanceField: 'distanceMeters',
        maxDistance: radiusKm * 1000,
        spherical: true,
        query: { status: RESTAURANT_STATUS.APPROVED },
      },
    },
    ...(Object.keys(extraMatch).length ? [{ $match: extraMatch }] : []),
  ]);
  return { docs, radiusKm };
}

function sortRestaurants(views, sort) {
  const comparators = {
    relevance: (a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0),
    rating: (a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount,
    time: (a, b) => a.etaMinutes - b.etaMinutes,
    cost: (a, b) => a.costForTwo - b.costForTwo,
  };
  const compare = comparators[sort] || comparators.relevance;
  return [...views].sort((a, b) => {
    if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;
    return compare(a, b);
  });
}

export async function listNearbyRestaurants({
  lat,
  lng,
  q,
  cuisine,
  veg,
  rating,
  sort,
  page,
  limit,
  user,
}) {
  const extraMatch = {};
  if (q) {
    const rx = { $regex: escapeRegex(q), $options: 'i' };
    extraMatch.$or = [{ name: rx }, { cuisines: rx }];
  }
  if (cuisine) {
    extraMatch.cuisines = { $regex: `^${escapeRegex(cuisine)}$`, $options: 'i' };
  }
  if (veg) extraMatch.isVegOnly = true;
  if (rating !== undefined) extraMatch.ratingAvg = { $gte: rating };

  const { docs, radiusKm } = await nearbyApprovedDocs(lat, lng, extraMatch);
  const now = new Date();
  const views = docs.map((doc) =>
    toRestaurantView(doc, { distanceKm: round1(doc.distanceMeters / 1000), now })
  );
  const sorted = sortRestaurants(views, sort);
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const items = sorted.slice((page - 1) * limit, page * limit);

  const favorites = await favoriteIdSet(user);
  if (favorites) {
    for (const item of items) item.isFavorite = favorites.has(String(item.id));
  }

  return {
    items,
    meta: { page, limit, total, totalPages, serviceRadiusKm: radiusKm },
  };
}

async function approvedRestaurantOr404(id) {
  requireObjectId(id, 'That restaurant does not exist.');
  const restaurant = await Restaurant.findOne({
    _id: id,
    status: RESTAURANT_STATUS.APPROVED,
  });
  if (!restaurant) {
    throw new ApiError(404, 'RESTAURANT_NOT_FOUND', 'That restaurant does not exist.');
  }
  return restaurant;
}

export async function getRestaurantDetails(id, { lat, lng, user } = {}) {
  const restaurant = await approvedRestaurantOr404(id);
  const plain = restaurant.toObject();
  const distanceKm =
    lat !== undefined && lng !== undefined
      ? round1(haversineKm([lng, lat], plain.location.coordinates))
      : null;
  const view = toRestaurantView(plain, { distanceKm });

  const favorites = await favoriteIdSet(user);
  if (favorites) view.isFavorite = favorites.has(String(view.id));
  return view;
}

// null for guests, otherwise the set of restaurant ids the caller favourited.
async function favoriteIdSet(user) {
  if (!user) return null;
  const doc = await User.findById(user._id).select('favorites').lean();
  return new Set((doc?.favorites || []).map((id) => String(id)));
}

function toMenuItemView(item) {
  return {
    id: item._id,
    category: item.category,
    name: item.name,
    description: item.description,
    price: item.price,
    imageUrl: item.imageUrl,
    isVeg: item.isVeg,
    isAvailable: item.isAvailable,
    isBestseller: item.isBestseller,
    gstPct: item.gstPct,
    sortOrder: item.sortOrder,
    variants: item.variants,
    addonGroups: item.addonGroups,
  };
}

export async function getRestaurantMenu(id) {
  const restaurant = await approvedRestaurantOr404(id);
  const [categories, items] = await Promise.all([
    MenuCategory.find({ restaurant: restaurant._id, isActive: true }).sort({
      sortOrder: 1,
      createdAt: 1,
    }),
    MenuItem.find({ restaurant: restaurant._id, deletedAt: null }).sort({
      sortOrder: 1,
      createdAt: 1,
    }),
  ]);

  return categories.map((category) => ({
    id: category._id,
    name: category.name,
    sortOrder: category.sortOrder,
    items: items
      .filter((item) => String(item.category) === String(category._id))
      .map(toMenuItemView),
  }));
}

export async function searchNearby({ q, lat, lng, type = 'all', limit }) {
  const pattern = new RegExp(escapeRegex(q), 'i');
  const wantRestaurants = type === 'all' || type === 'restaurants';
  const wantDishes = type === 'all' || type === 'dishes';

  const { docs } = await nearbyApprovedDocs(lat, lng);

  const restaurants = wantRestaurants
    ? docs
        .filter(
          (doc) =>
            pattern.test(doc.name) || (doc.cuisines || []).some((cuisine) => pattern.test(cuisine))
        )
        .map((doc) => toRestaurantView(doc, { distanceKm: round1(doc.distanceMeters / 1000) }))
        .slice(0, limit)
    : [];

  const nearbyIds = docs.map((doc) => doc._id);
  const restaurantNames = new Map(docs.map((doc) => [String(doc._id), doc.name]));

  const dishDocs =
    wantDishes && nearbyIds.length
      ? await MenuItem.find({
          restaurant: { $in: nearbyIds },
          deletedAt: null,
          name: pattern,
        }).limit(limit * 2)
      : [];

  const dishes = dishDocs
    .map((item) => ({
      id: item._id,
      name: item.name,
      price: item.price,
      imageUrl: item.imageUrl,
      isVeg: item.isVeg,
      isAvailable: item.isAvailable,
      restaurantId: item.restaurant,
      restaurantName: restaurantNames.get(String(item.restaurant)) || '',
    }))
    .slice(0, limit);

  return { restaurants, dishes };
}

export async function getHomeFeed({ lat, lng }) {
  const { docs, radiusKm } = await nearbyApprovedDocs(lat, lng);
  const now = new Date();
  const views = docs.map((doc) =>
    toRestaurantView(doc, { distanceKm: round1(doc.distanceMeters / 1000), now })
  );
  const openViews = views.filter((view) => view.isOpen);

  const cuisineCounts = new Map();
  for (const view of views) {
    for (const cuisine of view.cuisines || []) {
      const key = cuisine.toLowerCase();
      const existing = cuisineCounts.get(key) || { name: cuisine, count: 0 };
      existing.count += 1;
      cuisineCounts.set(key, existing);
    }
  }
  const cuisineChips = [...cuisineCounts.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 12);

  const topRated = sortRestaurants(openViews, 'rating')
    .filter((view) => view.ratingCount > 0)
    .slice(0, 6);
  const fastest = sortRestaurants(openViews, 'time').slice(0, 6);

  // Only banners that are switched on and inside their date window.
  const bannerDocs = await Banner.find({
    isActive: true,
    $and: [
      { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
      { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
    ],
  })
    .sort({ sortOrder: 1, createdAt: 1 })
    .limit(10)
    .lean();

  return {
    cuisineChips,
    topRated,
    fastest,
    banners: bannerDocs.map((banner) => ({
      id: banner._id,
      title: banner.title,
      imageUrl: banner.imageUrl,
      linkType: banner.linkType,
      linkTarget: banner.linkTarget,
    })),
    serviceRadiusKm: radiusKm,
  };
}
