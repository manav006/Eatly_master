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
