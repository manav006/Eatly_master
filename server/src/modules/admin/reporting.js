import { Order } from '../orders/model.js';
import { Restaurant } from '../restaurants/model.js';
import { Delivery, RiderProfile } from '../delivery/model.js';
import { ORDER_STATUS } from '../../config/constants.js';
import { serializeOrder } from '../orders/service.js';
import { User } from '../users/model.js';
import { normalizePhone } from '../../utils/phone.js';
import { ApiError } from '../../utils/ApiError.js';
import { getSetting } from '../settings/service.js';
import { AuditLog } from './transaction.js';
import { literalSearch, dateFilter } from './filters.js';

const dayMs = 86400000;
const offset = 330 * 60000;
export async function dashboard(query, now = new Date()) {
  const today = Math.floor((+now + offset) / dayMs) * dayMs - offset;
  const week = new Date(today - 6 * dayMs);
  const range = dateFilter(query, 'createdAt');
  const deliveredTotal = { $cond: [{ $eq: ['$status', 'DELIVERED'] }, '$pricing.total', 0] };
  const riderAlertMin = Number(await getSetting('riderAlertMin')) || 5;
  const [statuses, days, activeRestaurants, restaurantsPendingApproval, ridersOnline, ridersPendingApproval, ordersWaitingForRider] = await Promise.all([
    Order.aggregate([{ $match: range }, { $group: { _id: '$status', orders: { $sum: 1 }, gmv: { $sum: deliveredTotal } } }]),
    Order.aggregate([{ $match: { createdAt: { $gte: week, $lt: new Date(today + dayMs) } } },
      { $group: { _id: { $dateToString: { date: '$createdAt', format: '%Y-%m-%d', timezone: 'Asia/Kolkata' } },
        orders: { $sum: 1 }, gmv: { $sum: deliveredTotal } } }]),
    Restaurant.countDocuments({ status: 'approved' }), Restaurant.countDocuments({ status: 'pending' }),
    RiderProfile.countDocuments({ isOnline: true }), RiderProfile.countDocuments({ kycStatus: 'pending' }),
    Delivery.countDocuments({ rider: null, status: 'searching',
      searchStartedAt: { $lte: new Date(+now - riderAlertMin * 60000) } }),
  ]);
  const ordersByStatus = Object.fromEntries(Object.values(ORDER_STATUS).map(s => [s, 0]));
  let ordersInRange = 0, gmv = 0;
  for (const row of statuses) {
    ordersByStatus[row._id] = row.orders;
    ordersInRange += row.orders;
    gmv += row.gmv;
  }
  const daily = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(+week + index * dayMs + offset).toISOString().slice(0, 10);
    const row = days.find(d => d._id === date);
    return { date, orders: row?.orders ?? 0, gmv: row?.gmv ?? 0 };
  });
  return { ordersToday: daily[6].orders, ordersInRange, gmv, daily, ordersByStatus,
    averageOrderValue: ordersByStatus.DELIVERED ? Math.round(gmv / ordersByStatus.DELIVERED) : 0,
    activeRestaurants, restaurantsPendingApproval, ridersOnline, ridersPendingApproval,
    ordersWaitingForRider, riderAlertMin,
    cancellations: ordersByStatus.CANCELLED, rejections: ordersByStatus.REJECTED };
}

async function paginate(cursor, { page, limit }, sort = { createdAt: -1, _id: -1 }) {
  const [data, total] = await Promise.all([cursor.sort(sort).skip((page - 1) * limit).limit(limit).lean(),
    cursor.model.countDocuments(cursor.getFilter())]);
  return { data, meta: { page, limit, total, pages: Math.ceil(total / limit) || 1 } };
}

export async function orders(query) {
  const { status, rider, restaurant, orderNo, customerPhone } = query;
  const filter = { ...dateFilter(query, 'createdAt'), ...(status && { status }), ...(rider && { rider }),
    ...(restaurant && { restaurant }), ...(orderNo && { orderNo }) };
  if (customerPhone) filter.customer = (await User.findOne({ phone: normalizePhone(customerPhone) }).select('_id'))?._id ?? null;
  const result = await paginate(Order.find(filter).populate('restaurant', 'name logoUrl'), query);
  result.data = result.data.map(o => serializeOrder(o));
  return result;
}
export async function orderDetail(id) {
  const order = await Order.findById(id).select('-deliveryOtp').populate('restaurant', 'name logoUrl phone location')
    .populate('rider', 'name phone').lean();
  if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  return serializeOrder(order, { detail: true });
}
export function users(query) {
  const filter = query.role ? { role: query.role } : {};
  if (query.q) {
    const regex = literalSearch(query.q);
    filter.$or = [{ phone: regex }, { name: regex }, { email: regex }];
  }
  return paginate(User.find(filter).select('name phone email role isActive'), query);
}
export function auditLogs(query) {
  const { page, limit, from, to, ...filter } = query;
  return paginate(AuditLog.find({ ...filter, ...dateFilter({ from, to }, 'at') }).populate('admin', 'name phone'),
    { page, limit }, { at: -1, _id: -1 });
}
