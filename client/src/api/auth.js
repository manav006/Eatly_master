import api from './client.js';

// payload is { phone } or { email } - exactly one identifier.
export async function requestOtp(payload) {
  const { data } = await api.post('/auth/otp/request', payload);
  return data.data;
}

export async function verifyOtp(payload) {
  const { data } = await api.post('/auth/otp/verify', payload);
  return data.data;
}

// One-click demo login (only works when the server has DEMO_MODE=true).
export async function demoLogin(role) {
  const { data } = await api.post('/auth/demo-login', { role });
  return data.data;
}

export async function fetchPublicConfig() {
  const { data } = await api.get('/config');
  return data.data;
}

export async function logout(refreshToken) {
  const { data } = await api.post('/auth/logout', { refreshToken });
  return data.data;
}
