import api from './client.js';

const data = (response) => response.data.data;

// ---- Dashboard and orders (Part A) ----
export async function getDashboard(params = {}) {
  const res = await api.get('/admin/dashboard', { params });
  return data(res);
}

export async function listOrders(params = {}) {
  const res = await api.get('/admin/orders', { params });
  return { items: res.data.data, meta: res.data.meta };
}

export async function getOrder(orderId) {
  const res = await api.get(`/admin/orders/${orderId}`);
  return data(res);
}

export async function cancelOrder(orderId, reason) {
  const res = await api.post(`/admin/orders/${orderId}/cancel`, { reason });
  return data(res);
}

export async function reassignRider(orderId, riderId) {
  const res = await api.post(`/admin/orders/${orderId}/reassign-rider`, riderId ? { riderId } : {});
  return data(res);
}

// ---- Users ----
export async function listUsers(params = {}) {
  const res = await api.get('/admin/users', { params });
  return { items: res.data.data, meta: res.data.meta };
}

export async function blockUser(userId) {
  const res = await api.patch(`/admin/users/${userId}/block`);
  return data(res);
}

export async function unblockUser(userId) {
  const res = await api.patch(`/admin/users/${userId}/unblock`);
  return data(res);
}

// ---- Admin team (super admin manages; everyone lists read-only) ----
export async function getAdminTeam() {
  const res = await api.get('/admin/admins');
  return data(res);
}

export async function inviteAdmin(email) {
  const res = await api.post('/admin/admins', { email });
  return data(res);
}

export async function removeAdmin(userId) {
  const res = await api.delete(`/admin/admins/${userId}`);
  return data(res);
}

export async function cancelAdminInvite(inviteId) {
  const res = await api.delete(`/admin/admin-invites/${inviteId}`);
  return data(res);
}

// ---- Settings ----
export async function getSettings() {
  const res = await api.get('/admin/settings');
  return data(res);
}

export async function updateSettings(patch) {
  const res = await api.put('/admin/settings', patch);
  return data(res);
}

// ---- Audit log ----
export async function listAuditLogs(params = {}) {
  const res = await api.get('/admin/audit-logs', { params });
  return { items: res.data.data, meta: res.data.meta };
}

// ---- Restaurants ----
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

export async function unsuspendRestaurant(restaurantId) {
  const res = await api.patch(`/admin/restaurants/${restaurantId}/unsuspend`);
  return res.data.data;
}

export async function updateCommission(restaurantId, commissionPct) {
  const res = await api.patch(`/admin/restaurants/${restaurantId}/commission`, { commissionPct });
  return res.data.data;
}

// ---- Riders ----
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

// ---- Rider cash (Part B) ----
export async function recordCashDeposit(riderId, payload) {
  const res = await api.post(`/admin/riders/${riderId}/cash-deposit`, payload);
  return data(res);
}

export async function getCashLedger(riderId) {
  const res = await api.get(`/admin/riders/${riderId}/cash-ledger`);
  return data(res);
}

// ---- Coupons ----
export async function listCoupons(params = {}) {
  const res = await api.get('/admin/coupons', { params });
  return { items: res.data.data, meta: res.data.meta };
}

export async function getCoupon(couponId) {
  const res = await api.get(`/admin/coupons/${couponId}`);
  return data(res);
}

export async function createCoupon(payload) {
  const res = await api.post('/admin/coupons', payload);
  return data(res);
}

export async function updateCoupon(couponId, patch) {
  const res = await api.patch(`/admin/coupons/${couponId}`, patch);
  return data(res);
}

export async function deleteCoupon(couponId) {
  const res = await api.delete(`/admin/coupons/${couponId}`);
  return data(res);
}

// ---- Banners ----
export async function listBanners(params = {}) {
  const res = await api.get('/admin/banners', { params });
  return { items: res.data.data, meta: res.data.meta };
}

export async function createBanner(payload) {
  const res = await api.post('/admin/banners', payload);
  return data(res);
}

export async function updateBanner(bannerId, patch) {
  const res = await api.patch(`/admin/banners/${bannerId}`, patch);
  return data(res);
}

export async function deleteBanner(bannerId) {
  const res = await api.delete(`/admin/banners/${bannerId}`);
  return data(res);
}

// ---- Payouts ----
export async function generatePayouts(payload) {
  const res = await api.post('/admin/payouts/generate', payload);
  return data(res);
}

export async function listPayouts(params = {}) {
  const res = await api.get('/admin/payouts', { params });
  return { items: res.data.data, meta: res.data.meta };
}

export async function getPayout(payoutId) {
  const res = await api.get(`/admin/payouts/${payoutId}`);
  return data(res);
}

export async function markPayoutPaid(payoutId, payload) {
  const res = await api.patch(`/admin/payouts/${payoutId}/mark-paid`, payload);
  return data(res);
}

// ---- Reports ----
export async function getSalesReport(params = {}) {
  const res = await api.get('/admin/reports/sales', { params });
  return data(res);
}
export async function getCancellationsReport(params = {}) {
  const res = await api.get('/admin/reports/cancellations', { params });
  return data(res);
}

export async function getRidersReport(params = {}) {
  const res = await api.get('/admin/reports/riders', { params });
  return data(res);
}

// CSV endpoints need the login token, so a plain link cannot be used.
export async function downloadCsv(path, params = {}, filename = 'eatly-report.csv') {
  const res = await api.get(path, { params: { ...params, format: 'csv' }, responseType: 'blob' });
  const url = URL.createObjectURL(new Blob([res.data]));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// ---- Reviews moderation ----
export async function listReviews(params = {}) {
  const res = await api.get('/admin/reviews', { params });
  return { items: res.data.data, meta: res.data.meta };
}

export async function hideReview(reviewId) {
  const res = await api.patch(`/admin/reviews/${reviewId}/hide`);
  return data(res);
}

export async function unhideReview(reviewId) {
  const res = await api.patch(`/admin/reviews/${reviewId}/unhide`);
  return data(res);
}

// ---- Account deletion requests ----
export async function listAccountDeletions() {
  const res = await api.get('/admin/account-deletions');
  return res.data.data;
}
