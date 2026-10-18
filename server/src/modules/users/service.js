import { ApiError } from '../../utils/ApiError.js';

export function publicUser(user) {
  return {
    id: user._id,
    phone: user.phone,
    name: user.name,
    email: user.email,
    role: user.role,
    avatarUrl: user.avatarUrl,
    isActive: user.isActive,
    fcmTokens: user.fcmTokens,
    addresses: user.addresses,
    createdAt: user.createdAt,
  };
}

export function getProfile(user) {
  return publicUser(user);
}

export async function updateProfile(user, patch) {
  const { fcmToken, ...fields } = patch;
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
