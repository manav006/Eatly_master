import { Order } from '../orders/model.js';
import { Delivery, RiderProfile } from '../delivery/model.js';
import { dateFilter } from './filters.js';

const money = (field) => ({ $sum: `$${field}` });

function salesTotals(groupId) {
  return [
    {
      $group: {
        _id: groupId,
        orders: { $sum: 1 },
        subtotal: money('pricing.subtotal'),
        discount: money('pricing.discount'),
        deliveryFee: money('pricing.deliveryFee'),
        taxes: money('pricing.taxes'),
        total: money('pricing.total'),
      },
    },
  ];
}

export async function salesReport({ from, to, groupBy = 'day' }) {
  const match = { status: 'DELIVERED', ...dateFilter({ from, to }, 'createdAt') };

  if (groupBy === 'restaurant') {
    const rows = await Order.aggregate([
      { $match: match },
      ...salesTotals('$restaurant'),
      { $lookup: { from: 'restaurants', localField: '_id', foreignField: '_id', as: 'restaurant' } },
      { $addFields: { restaurant: { $ifNull: [{ $first: '$restaurant.name' }, 'Unknown restaurant'] } } },
      { $sort: { total: -1 } },
    ]);
    const data = rows.map((row) => ({
      restaurant: row.restaurant,
      restaurantId: row._id,
      orders: row.orders,
      subtotal: row.subtotal,
      discount: row.discount,
      deliveryFee: row.deliveryFee,
      taxes: row.taxes,
      total: row.total,
    }));
    return { data, csv: data };
  }

  const rows = await Order.aggregate([
    { $match: match },
    ...salesTotals({ $dateToString: { date: '$createdAt', format: '%Y-%m-%d', timezone: 'Asia/Kolkata' } }),
    { $sort: { _id: 1 } },
  ]);
  const data = rows.map((row) => ({
    date: row._id,
    orders: row.orders,
    subtotal: row.subtotal,
    discount: row.discount,
    deliveryFee: row.deliveryFee,
    taxes: row.taxes,
    total: row.total,
  }));
  return { data, csv: data };
}

export async function cancellationsReport({ from, to }) {
  const match = { status: { $in: ['CANCELLED', 'REJECTED'] }, ...dateFilter({ from, to }, 'createdAt') };

  const [result] = await Order.aggregate([
    { $match: match },
    {
      $project: {
        status: 1,
        reason: { $ifNull: ['$cancelReason', '$rejectReason'] },
        who: {
          $ifNull: [
            '$cancelledBy',
            {
              $let: {
                vars: {
                  entry: {
                    $first: {
                      $filter: {
                        input: '$timeline',
                        as: 'event',
                        cond: { $in: ['$$event.status', ['CANCELLED', 'REJECTED']] },
                      },
                    },
                  },
                },
                in: { $ifNull: ['$$entry.by', 'system'] },
              },
            },
          ],
        },
      },
    },
    {
      $facet: {
        byReason: [
          { $group: { _id: { $ifNull: ['$reason', '(no reason)'] }, count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
        ],
        byWho: [{ $group: { _id: '$who', count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } }],
        total: [{ $count: 'count' }],
      },
    },
  ]);

  const byReason = result.byReason.map((row) => ({ reason: row._id, count: row.count }));
  const byWho = result.byWho.map((row) => ({ by: row._id, count: row.count }));
  const total = result.total[0]?.count || 0;

  const csv = [
    ...byReason.map((row) => ({ dimension: 'reason', value: row.reason, count: row.count })),
    ...byWho.map((row) => ({ dimension: 'cancelled_by', value: row.by, count: row.count })),
  ];

  return { data: { total, byReason, byWho }, csv };
}

export async function ridersReport({ from, to }) {
  const range = dateFilter({ from, to }, 'deliveredAt');
  const rows = await Delivery.aggregate([
    { $match: { status: 'delivered', ...range } },
    {
      $group: {
        _id: '$rider',
        deliveries: { $sum: 1 },
        earnings: { $sum: '$earning' },
      },
    },
  ]);
  const byRider = new Map(rows.map((row) => [String(row._id), row]));

  const profiles = await RiderProfile.find().populate('user', 'name phone').lean();
  const data = profiles
    .map((profile) => {
      const row = byRider.get(String(profile.user?._id));
      return {
        riderId: profile._id,
        rider: profile.user?.name || '',
        phone: profile.user?.phone || '',
        kycStatus: profile.kycStatus,
        deliveries: row?.deliveries || 0,
        earnings: row?.earnings || 0,
        cashInHand: profile.cashInHand || 0,
      };
    })
    .sort((a, b) => b.earnings - a.earnings || b.deliveries - a.deliveries);

  return { data, csv: data };
}
