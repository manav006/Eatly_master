import api from './client.js';

export async function fetchCart() {
  const { data } = await api.get('/cart');
  return data.data;
}

export async function addCartItem(payload) {
  const { data } = await api.post('/cart/items', payload);
  return data.data;
}

export async function updateCartItem(cartItemId, quantity) {
  const { data } = await api.patch(`/cart/items/${cartItemId}`, { quantity });
  return data.data;
}

export async function removeCartItem(cartItemId) {
  const { data } = await api.delete(`/cart/items/${cartItemId}`);
  return data.data;
}

export async function clearCart() {
  const { data } = await api.post('/cart/clear');
  return data.data;
}

export async function validateCouponApi(code) {
  const { data } = await api.post('/coupons/validate', { code });
  return data.data;
}

export async function fetchQuote(payload) {
  const { data } = await api.post('/orders/quote', payload);
  return data.data;
}

export async function placeOrderApi(payload) {
  const { data } = await api.post('/orders', payload);
  return data.data;
}

export async function fetchOrders(params = {}) {
  const { data } = await api.get('/orders', { params });
  return { items: data.data, meta: data.meta };
}

export async function fetchOrder(orderId) {
  const { data } = await api.get(`/orders/${orderId}`);
  return data.data;
}

export async function cancelOrderApi(orderId, reason) {
  const { data } = await api.post(`/orders/${orderId}/cancel`, { reason });
  return data.data;
}

// Development-only simulator: READY -> PICKED_UP -> DELIVERED.
export async function devAdvanceOrder(orderId) {
  const { data } = await api.post(`/dev/orders/${orderId}/advance`);
  return data.data;
}
