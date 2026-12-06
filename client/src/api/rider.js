import api from './client.js';

export async function registerRider(payload) {
  const res = await api.post('/rider/register', payload);
  return res.data.data;
}

export async function submitRiderKyc(payload) {
  const res = await api.post('/rider/kyc', payload);
  return res.data.data;
}

export async function getRiderMe() {
  const res = await api.get('/rider/me');
  return res.data.data;
}

export async function setRiderOnline(isOnline) {
  const res = await api.patch('/rider/status', { isOnline });
  return res.data.data;
}

export async function sendRiderLocation({ lat, lng, heading }) {
  const res = await api.post('/rider/location', { lat, lng, heading });
  return res.data.data;
}

export async function getRiderOffer() {
  const res = await api.get('/rider/offers');
  return res.data.data;
}

export async function acceptRiderOffer(deliveryId) {
  const res = await api.post(`/rider/offers/${deliveryId}/accept`);
  return res.data.data;
}

export async function declineRiderOffer(deliveryId) {
  const res = await api.post(`/rider/offers/${deliveryId}/decline`);
  return res.data.data;
}

export async function getActiveDelivery() {
  const res = await api.get('/rider/deliveries/active');
  return res.data.data;
}

export async function listRiderDeliveries(params = {}) {
  const res = await api.get('/rider/deliveries', { params });
  return { items: res.data.data, meta: res.data.meta };
}

export async function markReachedRestaurant(deliveryId) {
  const res = await api.post(`/rider/deliveries/${deliveryId}/reached`);
  return res.data.data;
}

export async function markPickedUp(deliveryId) {
  const res = await api.post(`/rider/deliveries/${deliveryId}/picked-up`);
  return res.data.data;
}

export async function markDelivered(deliveryId, otp) {
  const res = await api.post(`/rider/deliveries/${deliveryId}/delivered`, { otp });
  return res.data.data;
}

export async function getRiderEarnings() {
  const res = await api.get('/rider/earnings');
  return res.data.data;
}
