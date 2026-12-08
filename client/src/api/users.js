import api from './client.js';

export async function getMe() {
  const { data } = await api.get('/users/me');
  return data.data;
}

export async function updateMe(patch) {
  const { data } = await api.patch('/users/me', patch);
  return data.data;
}

// Add/change a login identifier (phone or email) - OTP-verified server-side.
// payload is exactly one of { phone } or { email }.
export async function requestIdentifierOtp(payload) {
  const { data } = await api.post('/users/me/identifiers/otp/request', payload);
  return data.data;
}

export async function verifyIdentifierOtp(payload) {
  const { data } = await api.post('/users/me/identifiers/otp/verify', payload);
  return data.data;
}

export async function listAddresses() {
  const { data } = await api.get('/users/me/addresses');
  return data.data;
}

export async function createAddress(payload) {
  const { data } = await api.post('/users/me/addresses', payload);
  return data.data;
}

export async function updateAddress(addressId, payload) {
  const { data } = await api.patch(`/users/me/addresses/${addressId}`, payload);
  return data.data;
}

export async function deleteAddress(addressId) {
  const { data } = await api.delete(`/users/me/addresses/${addressId}`);
  return data.data;
}

export async function acceptTerms(version) {
  const { data } = await api.post('/users/me/accept-terms', { version });
  return data.data;
}

export async function requestAccountDeletion(reason = '') {
  const { data } = await api.post('/users/me/delete-request', { reason });
  return data.data;
}
