import { ApiError } from '../../utils/ApiError.js';
import { ROLES } from '../../config/constants.js';
import { TERMS_VERSION } from '../../config/constants.js';
import { User } from './model.js';
import { RiderProfile } from '../delivery/model.js';
import { Restaurant } from '../restaurants/model.js';

// Capabilities are derived fresh from the data on every call: admin flags
// from the user document, restaurant/rider from their profile documents.
// Every account is a customer first - admins also get their restaurant /
// rider capabilities computed (an admin can order like anyone else).
export async function capabilitiesForUser(user) {
  const isAdmin = user.role === ROLES.ADMIN;
  const [restaurant, riderProfile] = await Promise.all([
    Restaurant.findOne({ owner: user._id }).select('name status').lean(),
    RiderProfile.findOne({ user: user._id }).select('kycStatus').lean(),
  ]);
  return {
    isAdmin,
    isSuperAdmin: Boolean(isAdmin && user.isSuperAdmin),
    restaurant: restaurant
      ? { id: String(restaurant._id), name: restaurant.name, status: restaurant.status }
      : null,
    rider: riderProfile ? { status: riderProfile.kycStatus } : null,
  };
}

// Areas this account can open, derived from capabilities. Everyone starts
// as a customer; restaurant/rider capabilities and the admin flag add areas.
export async function areasForUser(user, capabilities) {
  const caps = capabilities || (await capabilitiesForUser(user));
  const areas = ['customer'];
  if (caps.rider) areas.push('rider');
  if (caps.restaurant) areas.push('restaurant');
  if (caps.isAdmin) areas.push('admin');
  return areas;
}

export async function publicUser(user) {
  const capabilities = await capabilitiesForUser(user);
  return {
    id: user._id,
    phone: user.phone || '',
    name: user.name,
    email: user.email || '',
    role: user.role,
    isSuperAdmin: Boolean(user.isSuperAdmin),
    capabilities,
    areas: await areasForUser(user, capabilities),
    avatarUrl: user.avatarUrl,
    isActive: user.isActive,
    fcmTokens: user.fcmTokens,
    addresses: user.addresses,
    acceptedTermsAt: user.acceptedTermsAt || null,
    acceptedTermsVersion: user.acceptedTermsVersion || '',
    deleteRequestedAt: user.deleteRequestedAt || null,
    createdAt: user.createdAt,
  };
}

export async function getProfile(user) {
  return publicUser(user);
}

export async function updateProfile(user, patch) {
  const { fcmToken, ...fields } = patch;

  // Login identifiers (phone/email) are never changed here - they require
  // OTP verification (see modules/auth/service.js identifier functions).
  // Platform flags are server-only too: never accept them from a client.
  delete fields.phone;
  delete fields.email;
  delete fields.role;
  delete fields.isAdmin;
  delete fields.isSuperAdmin;
  delete fields.capabilities;
  delete fields.areas;
  delete fields.isActive;

  Object.assign(user, fields);
  if (fcmToken && !user.fcmTokens.includes(fcmToken)) {
    user.fcmTokens.push(fcmToken);
  }
  await user.save();
  return publicUser(user);
}

export function listAddresses(user) {
  return user.addresses;
}

export async function addAddress(user, payload) {
  const makeDefault = payload.isDefault === true || user.addresses.length === 0;
  if (makeDefault) {
    user.addresses.forEach((address) => {
      address.isDefault = false;
    });
  }
  user.addresses.push({ ...payload, isDefault: makeDefault });
  await user.save();
  return user.addresses;
}

export async function updateAddress(user, addressId, payload) {
  const address = user.addresses.id(addressId);
  if (!address) {
    throw new ApiError(404, 'ADDRESS_NOT_FOUND', 'That address does not exist.');
  }

  const makeDefault = payload.isDefault === true;
  if (makeDefault) {
    user.addresses.forEach((item) => {
      item.isDefault = false;
    });
  }

  Object.assign(address, payload);
  if (makeDefault) address.isDefault = true;

  await user.save();
  return user.addresses;
}

export async function deleteAddress(user, addressId) {
  const address = user.addresses.id(addressId);
  if (!address) {
    throw new ApiError(404, 'ADDRESS_NOT_FOUND', 'That address does not exist.');
  }

  const wasDefault = address.isDefault;
  user.addresses.pull({ _id: addressId });

  if (wasDefault && user.addresses.length > 0) {
    user.addresses[0].isDefault = true;
  }

  await user.save();
  return user.addresses;
}

export async function acceptTerms(user, version) {
  user.acceptedTermsAt = new Date();
  user.acceptedTermsVersion = version;
  await user.save();
  return publicUser(user);
}

// Records the request for an admin to handle (real deletion needs a human:
// orders, payouts and KYC have legal retention rules).
export async function requestAccountDeletion(user, reason = '') {
  if (!user.deleteRequestedAt) {
    user.deleteRequestedAt = new Date();
    user.deleteRequestReason = reason || '';
    await user.save();
  }
  return {
    requestedAt: user.deleteRequestedAt,
    reason: user.deleteRequestReason || '',
    termsVersion: user.acceptedTermsVersion || TERMS_VERSION,
  };
}
