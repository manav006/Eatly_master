import api from './client.js';

export async function requestOtp(phone) {
  const { data } = await api.post('/auth/otp/request', { phone });
  return data.data;
}

export async function verifyOtp(payload) {
  const { data } = await api.post('/auth/otp/verify', payload);
  return data.data;
}

export async function logout(refreshToken) {
  const { data } = await api.post('/auth/logout', { refreshToken });
  return data.data;
}
