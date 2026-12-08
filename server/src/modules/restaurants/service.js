import { getSetting } from '../settings/service.js';
import { ApiError } from '../../utils/ApiError.js';
import { ROLES, RESTAURANT_STATUS } from '../../config/constants.js';
import { uniqueSlug } from '../../utils/slug.js';
import { encryptValue, maskAccountNumber } from '../../utils/encryption.js';
import { documentSignedUrl } from '../uploads/cloudinary.service.js';
import { notifyAdmins } from '../notifications/service.js';
import { Restaurant } from './model.js';

function toGeoPoint(location) {
  if (Array.isArray(location)) {
    return { type: 'Point', coordinates: [location[0], location[1]] };
  }
  return { type: 'Point', coordinates: [location.coordinates[0], location.coordinates[1]] };
}

export function serializeRestaurant(restaurant, { forAdmin = false } = {}) {
  const plain = restaurant.toObject ? restaurant.toObject() : restaurant;

  const documents = (plain.documents || []).map((doc) => {
    const view = { type: doc.type, number: doc.number, verified: doc.verified };
    if (forAdmin) {
      view.url = documentSignedUrl(doc.publicId, doc.format);
    } else {
      view.hasFile = Boolean(doc.publicId);
    }
    return view;
  });

  const bank = plain.bank || {};
  const bankView = {
    holderName: bank.holderName || '',
    ifsc: bank.ifsc || '',
    upiId: bank.upiId || '',
    accountNoMasked: maskAccountNumber(bank.accountNoEncrypted),
    hasAccount: Boolean(bank.accountNoEncrypted),
  };

  return {
    id: plain._id,
    owner: plain.owner,
    name: plain.name,
    slug: plain.slug,
    description: plain.description,
    phone: plain.phone,
    email: plain.email,
    address: plain.address,
    location: plain.location,
    cuisines: plain.cuisines,
    costForTwo: plain.costForTwo,
    isVegOnly: plain.isVegOnly,
    logoUrl: plain.logoUrl,
    coverUrl: plain.coverUrl,
    status: plain.status,
    rejectReason: plain.rejectReason,
    isOpen: plain.isOpen,
    avgPrepTimeMin: plain.avgPrepTimeMin,
    commissionPct: plain.commissionPct,
    packagingFee: plain.packagingFee,
    minOrder: plain.minOrder,
    ratingAvg: plain.ratingAvg,
    ratingCount: plain.ratingCount,
    hours: plain.hours,
    documents,
    bank: bankView,
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
}

export async function getOwnRestaurantOrThrow(user) {
  const restaurant = await Restaurant.findOne({ owner: user._id });
  if (!restaurant) {
    throw new ApiError(404, 'RESTAURANT_NOT_FOUND', 'You have not registered a restaurant yet.');
  }
  return restaurant;
}

export async function registerRestaurant(user, payload) {
  if (user.role === ROLES.RIDER || user.role === ROLES.ADMIN) {
    throw new ApiError(403, 'FORBIDDEN', 'This account cannot register a restaurant.');
  }

  const existing = await Restaurant.findOne({ owner: user._id });
  if (existing) {
    throw new ApiError(409, 'RESTAURANT_EXISTS', 'You already have a restaurant registered.');
  }

  const restaurant = await Restaurant.create({
    owner: user._id,
    commissionPct: await getSetting('defaultCommissionPct'),
    name: payload.name,
    slug: uniqueSlug(payload.name),
    description: payload.description || '',
    phone: payload.phone || user.phone || '',
    email: payload.email || user.email || '',
    address: payload.address,
    location: toGeoPoint(payload.location),
    cuisines: payload.cuisines,
    costForTwo: payload.costForTwo,
    isVegOnly: payload.isVegOnly || false,
    logoUrl: payload.logoUrl || '',
    coverUrl: payload.coverUrl || '',
    status: RESTAURANT_STATUS.PENDING,
  });

  if (user.role !== ROLES.RESTAURANT_OWNER) {
    user.role = ROLES.RESTAURANT_OWNER;
    await user.save();
  }

  await notifyAdmins({
    type: 'approval_pending',
    title: 'New restaurant waiting for approval',
    body: `${restaurant.name} submitted its registration for review.`,
    data: { restaurantId: restaurant._id },
  });

  return restaurant;
}

const DETAIL_FIELDS = [
  'name',
  'description',
  'phone',
  'email',
  'cuisines',
  'costForTwo',
  'isVegOnly',
  'logoUrl',
  'coverUrl',
  'avgPrepTimeMin',
  'packagingFee',
  'minOrder',
];

export async function updateOwnRestaurant(user, patch) {
  const restaurant = await getOwnRestaurantOrThrow(user);

  if (patch.isOpen === true && restaurant.status !== RESTAURANT_STATUS.APPROVED) {
    throw new ApiError(
      403,
      'RESTAURANT_NOT_APPROVED',
      'Your restaurant can only be opened after it is approved.'
    );
  }

  const touchesDetails =
    DETAIL_FIELDS.some((field) => patch[field] !== undefined) ||
    patch.address !== undefined ||
    patch.location !== undefined;

  if (touchesDetails && restaurant.status === RESTAURANT_STATUS.REJECTED) {
    restaurant.status = RESTAURANT_STATUS.PENDING;
    restaurant.rejectReason = '';
  }

  for (const field of DETAIL_FIELDS) {
    if (patch[field] !== undefined) restaurant[field] = patch[field];
  }
  if (patch.address) {
    restaurant.address = { ...restaurant.address, ...patch.address };
  }
  if (patch.location !== undefined) {
    restaurant.location = toGeoPoint(patch.location);
  }
  if (patch.isOpen !== undefined) restaurant.isOpen = patch.isOpen;

  await restaurant.save();
  return restaurant;
}

export async function updateHours(user, hours) {
  const restaurant = await getOwnRestaurantOrThrow(user);
  restaurant.hours = hours;
  await restaurant.save();
  return restaurant;
}

export async function attachDocuments(user, { documents, bank }) {
  const restaurant = await getOwnRestaurantOrThrow(user);

  for (const incoming of documents) {
    const existing = restaurant.documents.find((doc) => doc.type === incoming.type);
    const values = {
      number: incoming.number || existing?.number || '',
      publicId: incoming.publicId || existing?.publicId || '',
      format: incoming.format || existing?.format || '',
    };
    if (existing) {
      Object.assign(existing, values);
    } else {
      restaurant.documents.push({ type: incoming.type, ...values });
    }
  }

  if (bank) {
    restaurant.bank = {
      holderName: bank.holderName,
      accountNoEncrypted: encryptValue(bank.accountNo),
      ifsc: bank.ifsc,
      upiId: bank.upiId || '',
    };
  }

  if (restaurant.status === RESTAURANT_STATUS.REJECTED) {
    restaurant.status = RESTAURANT_STATUS.PENDING;
    restaurant.rejectReason = '';
  }

  await restaurant.save();
  return restaurant;
}

export async function approveRestaurant(restaurant, commissionPct) {
  restaurant.status = RESTAURANT_STATUS.APPROVED;
  restaurant.rejectReason = '';
  restaurant.commissionPct = commissionPct;
  restaurant.documents.forEach((doc) => {
    doc.verified = true;
  });
  await restaurant.save();
  return restaurant;
}

export async function rejectRestaurant(restaurant, reason) {
  restaurant.status = RESTAURANT_STATUS.REJECTED;
  restaurant.rejectReason = reason;
  restaurant.isOpen = false;
  await restaurant.save();
  return restaurant;
}

export async function suspendRestaurant(restaurant) {
  restaurant.status = RESTAURANT_STATUS.SUSPENDED;
  restaurant.isOpen = false;
  await restaurant.save();
  return restaurant;
}
