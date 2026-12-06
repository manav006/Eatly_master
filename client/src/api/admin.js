import api from './client.js';

export async function listRestaurants(params = {}) {
  const res = await api.get('/admin/restaurants', { params });
  return res.data;
}

export async function getRestaurant(restaurantId) {
  const res = await api.get(`/admin/restaurants/${restaurantId}`);
  return res.data.data;
}

export async function approveRestaurant(restaurantId, commissionPct) {
  const res = await api.patch(`/admin/restaurants/${restaurantId}/approve`, { commissionPct });
  return res.data.data;
}

export async function rejectRestaurant(restaurantId, reason) {
  const res = await api.patch(`/admin/restaurants/${restaurantId}/reject`, { reason });
  return res.data.data;
}

export async function suspendRestaurant(restaurantId) {
  const res = await api.patch(`/admin/restaurants/${restaurantId}/suspend`);
  return res.data.data;
}

export async function listRiders(params = {}) {
  const res = await api.get('/admin/riders', { params });
  return res.data;
}

export async function getRider(riderId) {
  const res = await api.get(`/admin/riders/${riderId}`);
  return res.data.data;
}

export async function approveRider(riderId) {
  const res = await api.patch(`/admin/riders/${riderId}/approve`);
  return res.data.data;
}

export async function rejectRider(riderId, reason) {
  const res = await api.patch(`/admin/riders/${riderId}/reject`, { reason });
  return res.data.data;
}

export async function blockRider(riderId) {
  const res = await api.patch(`/admin/riders/${riderId}/block`);
  return res.data.data;
}
