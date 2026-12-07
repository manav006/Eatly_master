import api from './client.js';

// ---- Reviews ----
export async function submitOrderReview(orderId, payload) {
  const res = await api.post(`/orders/${orderId}/review`, payload);
  return res.data.data;
}

export async function fetchRestaurantReviews(restaurantId, params = {}) {
  const res = await api.get(`/restaurants/${restaurantId}/reviews`, { params });
  return { items: res.data.data, meta: res.data.meta };
}

// ---- Favourites ----
export async function fetchFavorites(params = {}) {
  const res = await api.get('/favorites', { params });
  return res.data.data;
}

export async function addFavorite(restaurantId) {
  const res = await api.post(`/favorites/${restaurantId}`);
  return res.data.data;
}

export async function removeFavorite(restaurantId) {
  const res = await api.delete(`/favorites/${restaurantId}`);
  return res.data.data;
}

// ---- Reorder ----
export async function reorderOrder(orderId, replace = false) {
  const res = await api.post(`/orders/${orderId}/reorder`, { replace });
  return res.data.data;
}

// ---- Notifications ----
export async function fetchNotifications(params = {}) {
  const res = await api.get('/notifications', { params });
  return { items: res.data.data, meta: res.data.meta };
}

export async function fetchUnreadNotificationCount() {
  const res = await api.get('/notifications/unread-count');
  return res.data.data.count;
}

export async function markNotificationRead(notificationId) {
  const res = await api.patch(`/notifications/${notificationId}/read`);
  return res.data.data;
}

export async function markAllNotificationsRead() {
  const res = await api.post('/notifications/read-all');
  return res.data.data;
}

// ---- Invoice ----
export async function fetchInvoice(orderId) {
  const res = await api.get(`/orders/${orderId}/invoice`);
  return res.data.data;
}
