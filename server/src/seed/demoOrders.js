import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDatabase } from '../config/db.js';
import { User } from '../modules/users/model.js';
import { Restaurant } from '../modules/restaurants/model.js';
import { MenuItem } from '../modules/menu/model.js';
import { Order } from '../modules/orders/model.js';
import { Delivery, RiderProfile } from '../modules/delivery/model.js';
import { RiderDeposit } from '../modules/payouts/model.js';
import { Review } from '../modules/reviews/model.js';
import { applyReviewRatings } from '../modules/reviews/rating.js';
import { Notification } from '../modules/notifications/model.js';
import { createNotification } from '../modules/notifications/service.js';
import { getSetting } from '../modules/settings/service.js';
import { round1 } from '../utils/geo.js';
import { exitIfProduction } from '../utils/devGuard.js';

const DEMO_PREFIX = 'EATLY-DEMO-';
const ORDER_COUNT = 40;

// Small deterministic random generator so every run makes the same demo data.
let rngState = 42;
function random() {
  rngState = (rngState * 1664525 + 1013904223) % 4294967296;
  return rngState / 4294967296;
}
function pick(list) {
  return list[Math.floor(random() * list.length)];
}

function timelineFor(status, placedAt, acceptedAt, readyAt, extra) {
  const entries = [
    { status: 'PLACED', by: 'customer', note: 'Order placed (Cash on Delivery)', at: placedAt },
    { status: 'ACCEPTED', by: 'restaurant', note: 'Accepted', at: acceptedAt },
    { status: 'PREPARING', by: 'restaurant', note: 'Preparing your food', at: new Date(+acceptedAt + 5 * 60000) },
    { status: 'READY', by: 'restaurant', note: 'Food is ready for pickup', at: readyAt },
  ];
  if (status === 'DELIVERED') {
    entries.push({ status: 'PICKED_UP', by: 'rider', note: 'Picked up from restaurant', at: new Date(+readyAt + 5 * 60000) });
    entries.push({ status: 'DELIVERED', by: 'rider', note: 'Delivered - cash collected', at: extra });
  } else if (status === 'CANCELLED') {
    entries.push({ status: 'CANCELLED', by: 'customer', note: 'Changed my mind', at: extra });
  } else {
    entries.push({ status: 'REJECTED', by: 'restaurant', note: 'Items out of stock', at: extra });
  }
  return entries;
}

async function run() {
  exitIfProduction('demo-orders');
  if (!env.mongodbUri) {
    console.log('[demo-orders] MONGODB_URI is not set. Add it to server/.env first.');
    process.exit(0);
  }

  await connectDatabase();

  const restaurants = await Restaurant.find({ status: 'approved' }).lean();
  const riders = await RiderProfile.find({ kycStatus: 'approved' }).populate('user', 'name phone').lean();
  const customers = await User.find({ role: 'customer' }).lean();
  const admin = await User.findOne({ role: 'admin' }).lean();

  if (restaurants.length === 0 || riders.length === 0 || customers.length === 0) {
    console.error('[demo-orders] Run "npm run seed" first (needs approved restaurants, riders and customers).');
    await mongoose.disconnect();
    process.exit(1);
  }

  // Remove a previous run so re-running never duplicates data.
  const old = await Order.find({ orderNo: new RegExp(`^${DEMO_PREFIX}`) }).select('_id').lean();
  if (old.length) {
    const ids = old.map((order) => order._id);
    // Reverse the rating contribution of the old demo reviews first, so
    // restaurant/rider averages stay consistent across re-runs.
    const oldReviews = await Review.find({ order: { $in: ids } });
    for (const review of oldReviews) await applyReviewRatings(review, -1);
    await Review.deleteMany({ order: { $in: ids } });
    await Notification.deleteMany({ 'data.demo': true });
    await Delivery.deleteMany({ order: { $in: ids } });
    await Order.deleteMany({ _id: { $in: ids } });
    console.log(`[demo-orders] Removed ${ids.length} demo orders from the previous run.`);
  }

  const basePay = Number(await getSetting('riderBasePay')) || 2000;
  const perKm = Number(await getSetting('riderPerKm')) || 600;
  const now = Date.now();
  const dayMs = 86400000;

  const createdDelivered = [];
  for (let index = 0; index < ORDER_COUNT; index += 1) {
    const restaurant = restaurants[index % restaurants.length];
    const customer = pick(customers);
    const menu = await MenuItem.find({ restaurant: restaurant._id, deletedAt: null }).limit(6).lean();
    if (!menu.length) continue;

    const status = index % 13 === 5 ? 'CANCELLED' : index % 17 === 9 ? 'REJECTED' : 'DELIVERED';
    const itemCount = 1 + Math.floor(random() * 3);
    const items = [];
    for (let n = 0; n < itemCount; n += 1) {
      const item = pick(menu);
      const quantity = 1 + Math.floor(random() * 2);
      items.push({
        menuItem: item._id,
        name: item.name,
        variantName: null,
        addons: [],
        unitPrice: item.price,
        quantity,
        lineTotal: item.price * quantity,
      });
    }
    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
    const taxes = Math.round(subtotal * 0.05);
    const pricing = {
      subtotal,
      discount: 0,
      deliveryFee: 2500,
      packagingFee: 2000,
      platformFee: 500,
      taxes,
      total: subtotal + 2500 + 2000 + 500 + taxes,
    };

    const address = customer.addresses?.[0] || {
      label: 'Home',
      line1: 'Demo Street',
      city: 'Vadodara',
      pincode: '391760',
      location: { type: 'Point', coordinates: [restaurant.location.coordinates[0] + 0.01, restaurant.location.coordinates[1] + 0.01] },
    };

    const placedAt = new Date(now - Math.floor(random() * 7 * dayMs) - index * 60000);
    const acceptedAt = new Date(+placedAt + 4 * 60000);
    const readyAt = new Date(+placedAt + 25 * 60000);
    const finalAt = new Date(+placedAt + (40 + Math.floor(random() * 20)) * 60000);
    const rider = riders[index % riders.length];
    const order = await Order.create({
      orderNo: `${DEMO_PREFIX}${String(index + 1).padStart(2, '0')}`,
      customer: customer._id,
      restaurant: restaurant._id,
      rider: status === 'DELIVERED' ? rider.user._id : null,
      status,
      addressSnapshot: {
        label: address.label || 'Home',
        line1: address.line1,
        line2: address.line2 || '',
        landmark: address.landmark || '',
        city: address.city || '',
        pincode: address.pincode || '',
        location: address.location,
      },
      items,
      pricing,
      cashToCollect: pricing.total,
      cashCollectedAt: status === 'DELIVERED' ? finalAt : null,
      instructions: random() > 0.7 ? 'Please ring the bell twice' : '',
      deliveryOtp: '1234',
      prepTimeMin: 20,
      timeline: timelineFor(status, placedAt, acceptedAt, readyAt, finalAt),
      placedAt,
      acceptedAt,
      readyAt,
      pickedUpAt: status === 'DELIVERED' ? new Date(+readyAt + 5 * 60000) : null,
      deliveredAt: status === 'DELIVERED' ? finalAt : null,
      rejectedAt: status === 'REJECTED' ? finalAt : null,
      rejectReason: status === 'REJECTED' ? 'Items out of stock' : null,
      cancelledAt: status === 'CANCELLED' ? finalAt : null,
      cancelledBy: status === 'CANCELLED' ? 'customer' : null,
      cancelReason: status === 'CANCELLED' ? 'Changed my mind' : null,
    });

    // Mongoose sets createdAt to "now" on insert; keep the historical time so
    // the dashboard chart and sales report show the last 7 days. The native
    // driver bypasses the timestamps plugin.
    await Order.collection.updateOne({ _id: order._id }, { $set: { createdAt: placedAt } });

    if (status === 'DELIVERED') {
      const distanceKm = round1(1 + random() * 4);
      const earning = Math.round(basePay + perKm * distanceKm);
      await Delivery.create({
        order: order._id,
        rider: rider.user._id,
        status: 'delivered',
        offers: [{ rider: rider.user._id, offeredAt: acceptedAt, expiresAt: readyAt, response: 'accepted' }],
        searchStartedAt: acceptedAt,
        assignedAt: new Date(+acceptedAt + 60000),
        reachedRestaurantAt: new Date(+readyAt - 5 * 60000),
        pickedUpAt: order.pickedUpAt,
        deliveredAt: finalAt,
        distanceKm,
        earning,
      });
      createdDelivered.push(order);
    }
  }

  // Reviews for some delivered orders, applied through the same rating helper
  // as real reviews so restaurant and rider averages stay consistent.
  const comments = [
    'Loved the food, arrived hot.',
    'Good portions, but a little late.',
    'Packaging was neat. Will order again.',
    'Tasty! The rider was polite too.',
    'Average experience this time.',
    'Fresh food and quick delivery.',
  ];
  let reviewCount = 0;
  for (let index = 0; index < createdDelivered.length; index += 1) {
    if (index % 3 === 0) continue;
    const order = createdDelivered[index];
    const rating = 3 + (index % 3);
    const review = await Review.create({
      order: order._id,
      customer: order.customer,
      restaurant: order.restaurant,
      rider: order.rider || null,
      restaurantRating: rating,
      riderRating: order.rider ? 3 + ((index + 1) % 3) : null,
      comment: index % 4 === 0 ? '' : comments[index % comments.length],
    });
    await Review.collection.updateOne(
      { _id: review._id },
      { $set: { createdAt: new Date(+order.deliveredAt + 60 * 60 * 1000) } }
    );
    await applyReviewRatings(review, 1);
    reviewCount += 1;

    if (index < 2) {
      review.restaurantReply = 'Thank you for the feedback - see you again soon!';
      review.restaurantReplyAt = new Date(+order.deliveredAt + 2 * 60 * 60 * 1000);
      await review.save();
    }
  }

  // A couple of favourites for the demo customer.
  if (customers[0] && restaurants.length) {
    await User.updateOne(
      { _id: customers[0]._id },
      { $addToSet: { favorites: { $each: restaurants.slice(0, 2).map((restaurant) => restaurant._id) } } }
    );
  }

  // Demo notifications (marked with data.demo so a re-run can clean them).
  const sampleOrder = createdDelivered[0];
  if (customers[0]) {
    await createNotification(customers[0]._id, {
      type: 'order_delivered',
      title: 'Order delivered',
      body: 'Your demo order was delivered. Rate it to help other customers.',
      data: { orderId: sampleOrder?._id, restaurantId: sampleOrder?.restaurant, demo: true },
    });
    await createNotification(customers[0]._id, {
      type: 'offer',
      title: 'Rs 50 off this weekend',
      body: 'Use code FLAT50 on your next order.',
      data: { demo: true },
    });
  }
  for (const restaurant of restaurants.slice(0, 2)) {
    await createNotification(restaurant.owner, {
      type: 'new_order',
      title: 'New order received',
      body: `A demo order arrived at ${restaurant.name}.`,
      data: { restaurantId: restaurant._id, demo: true },
    });
  }
  if (riders[0]?.user?._id) {
    await createNotification(riders[0].user._id, {
      type: 'delivery_assigned',
      title: 'New delivery assigned',
      body: 'A demo delivery is ready for you.',
      data: { demo: true },
    });
  }

  // Keep cash in hand consistent with delivered orders minus deposits.
  for (const rider of riders) {
    const riderUserId = rider.user._id;
    const collected = await Order.aggregate([
      { $match: { rider: riderUserId, status: 'DELIVERED' } },
      { $group: { _id: null, sum: { $sum: '$cashToCollect' } } },
    ]);
    const deposited = await RiderDeposit.aggregate([
      { $match: { rider: riderUserId } },
      { $group: { _id: null, sum: { $sum: '$amount' } } },
    ]);
    const cashInHand = Math.max(0, (collected[0]?.sum || 0) - (deposited[0]?.sum || 0));
    await RiderProfile.updateOne({ _id: rider._id }, { $set: { cashInHand } });
  }

  console.log(`[demo-orders] Created ${ORDER_COUNT} demo orders (${createdDelivered.length} delivered with riders, ${reviewCount} reviews).`);
  console.log('[demo-orders] Riders:', riders.map((rider) => rider.user?.phone).join(', '));
  console.log('[demo-orders] Log in as an admin (SUPER_ADMIN_EMAIL account) to see them:', admin?.email || admin?.phone || '(no admin yet - set SUPER_ADMIN_EMAIL and log in by email)');
  console.log('[demo-orders] OTP in development is 123456.');

  await mongoose.disconnect();
}

run().catch(async (error) => {
  console.error('[demo-orders] Failed:', error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
