import api from './client.js';

function envelope(response) {
  return response.data;
}

export async function registerRestaurant(payload) {
  const res = await api.post('/restaurant-portal/register', payload);
  return envelope(res).data;
}

export async function getMyRestaurant() {
  const res = await api.get('/restaurant-portal/me');
  return envelope(res).data;
}

export async function updateMyRestaurant(patch) {
  const res = await api.patch('/restaurant-portal/me', patch);
  return envelope(res).data;
}

export async function updateHours(hours) {
  const res = await api.put('/restaurant-portal/hours', { hours });
  return envelope(res).data;
}

export async function attachDocuments(payload) {
  const res = await api.post('/restaurant-portal/documents', payload);
  return envelope(res).data;
}

export async function listCategories() {
  const res = await api.get('/restaurant-portal/menu/categories');
  return envelope(res).data;
}

export async function createCategory(payload) {
  const res = await api.post('/restaurant-portal/menu/categories', payload);
  return envelope(res).data;
}

export async function updateCategory(categoryId, patch) {
  const res = await api.patch(`/restaurant-portal/menu/categories/${categoryId}`, patch);
  return envelope(res).data;
}

export async function deleteCategory(categoryId) {
  const res = await api.delete(`/restaurant-portal/menu/categories/${categoryId}`);
  return envelope(res).data;
}

export async function listItems(category) {
  const res = await api.get('/restaurant-portal/menu/items', { params: category ? { category } : {} });
  return envelope(res).data;
}

export async function createItem(payload) {
  const res = await api.post('/restaurant-portal/menu/items', payload);
  return envelope(res).data;
}

export async function updateItem(itemId, patch) {
  const res = await api.patch(`/restaurant-portal/menu/items/${itemId}`, patch);
  return envelope(res).data;
}

export async function deleteItem(itemId) {
  const res = await api.delete(`/restaurant-portal/menu/items/${itemId}`);
  return envelope(res).data;
}

// Live order queue
export async function listRestaurantOrders(params = {}) {
  const res = await api.get('/restaurant-portal/orders', { params });
  return { items: envelope(res).data, meta: envelope(res).meta };
}

export async function getRestaurantOrder(orderId) {
  const res = await api.get(`/restaurant-portal/orders/${orderId}`);
  return envelope(res).data;
}

export async function acceptRestaurantOrder(orderId, prepTimeMin) {
  const res = await api.post(`/restaurant-portal/orders/${orderId}/accept`, { prepTimeMin });
  return envelope(res).data;
}

export async function rejectRestaurantOrder(orderId, reason) {
  const res = await api.post(`/restaurant-portal/orders/${orderId}/reject`, { reason });
  return envelope(res).data;
}

export async function markRestaurantOrderPreparing(orderId) {
  const res = await api.post(`/restaurant-portal/orders/${orderId}/preparing`);
  return envelope(res).data;
}

export async function markRestaurantOrderReady(orderId) {
  const res = await api.post(`/restaurant-portal/orders/${orderId}/ready`);
  return envelope(res).data;
}

// Reviews
export async function listMyReviews(params = {}) {
  const res = await api.get('/restaurant-portal/reviews', { params });
  return { data: envelope(res).data, meta: envelope(res).meta };
}

export async function replyToReview(reviewId, reply) {
  const res = await api.post(`/restaurant-portal/reviews/${reviewId}/reply`, { reply });
  return envelope(res).data;
}
