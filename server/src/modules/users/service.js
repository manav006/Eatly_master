import { ApiError } from '../../utils/ApiError.js';
import { TERMS_VERSION } from '../../config/constants.js';
import { User } from './model.js';

export function publicUser(user) {
  return {
    id: user._id,
    phone: user.phone || '',
    name: user.name,
    email: user.email || '',
    role: user.role,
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

export function getProfile(user) {
  return publicUser(user);
}

export async function updateProfile(user, patch) {
  const { fcmToken, ...fields } = patch;

  if (fields.phone) {
    const taken = await User.exists({ phone: fields.phone, _id: { $ne: user._id } });
    if (taken) {
      throw new ApiError(409, 'PHONE_IN_USE', 'That phone number is already used by another account.');
    }
  }
  if (fields.email) {
    const taken = await User.exists({
      email: fields.email.toLowerCase(),
      _id: { $ne: user._id },
    });
    if (taken) {
      throw new ApiError(409, 'EMAIL_IN_USE', 'That email is already used by another account.');
    }
  }
  if (fields.email === '' && !user.phone && !fields.phone) {
    throw new ApiError(
      400,
      'CONTACT_REQUIRED',
      'Add a phone number before removing your email address.'
    );
  }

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
