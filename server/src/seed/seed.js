import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDatabase } from '../config/db.js';
import { encryptValue } from '../utils/encryption.js';
import { exitIfProduction } from '../utils/devGuard.js';
import { User } from '../modules/users/model.js';
import { Restaurant } from '../modules/restaurants/model.js';
import { MenuCategory, MenuItem } from '../modules/menu/model.js';
import { ensureDefaultSettings } from '../modules/settings/service.js';
import { Coupon } from '../modules/coupons/model.js';
import { RiderProfile } from '../modules/delivery/model.js';
import { migrateRoles } from './migrateRoles.js';

const SEED_CENTER = { lat: 22.3, lng: 73.36, label: 'Parul University, Waghodia (Vadodara)' };
const RIDER_SEED_LOCATION = { lat: 22.3, lng: 73.36, label: 'Parul University, Waghodia' };

// Every seeded account is a plain customer; restaurant/rider capabilities
// come from the seeded restaurant/rider documents below. There is no seeded
// admin - admins come from SUPER_ADMIN_EMAIL or create-admin only.
const DEMO_USERS = [
  { phone: '+919000000002', name: 'Asha Customer', role: 'customer', email: 'customer@demo.eatly.test' },
  { phone: '+919000000003', name: 'Ravi Customer', role: 'customer', email: 'customer2@demo.eatly.test' },
  { phone: '+919000000004', name: 'Sam Rider', role: 'customer', email: 'rider@demo.eatly.test' },
  { phone: '+919000000005', name: 'Neha Rider', role: 'customer', email: 'rider2@demo.eatly.test' },
  { phone: '+919000000006', name: 'Maharaja Owner', role: 'customer', email: 'owner@demo.eatly.test' },
  { phone: '+919000000007', name: 'Pizza Owner', role: 'customer', email: 'owner2@demo.eatly.test' },
  { phone: '+919000000008', name: 'Biryani Owner', role: 'customer', email: 'owner3@demo.eatly.test' },
];

const RIDERS = [
  { phone: '+919000000004', vehicleType: 'bike', vehicleNo: 'GJ-06-AB-1234', licenseNo: 'GJ0620200001' },
  { phone: '+919000000005', vehicleType: 'scooter', vehicleNo: 'GJ-06-CD-5678', licenseNo: 'GJ0620200002' },
];

const WEEK_HOURS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(
  (day) => ({ day, open: '09:00', close: '23:00', isClosed: false })
);

const RESTAURANTS = [
  {
    ownerPhone: '+919000000006',
    name: 'Maharaja Thali',
    slug: 'maharaja-thali',
    description: 'Home-style Gujarati thali and North Indian curries.',
    cuisines: ['Gujarati', 'North Indian', 'Thali'],
    costForTwo: 40000,
    isVegOnly: true,
    isOpen: true,
    avgPrepTimeMin: 20,
    ratingAvg: 4.4,
    ratingCount: 214,
    location: { type: 'Point', coordinates: [73.355, 22.302] },
    address: { line1: '12 Parul University Road', city: 'Vadodara', pincode: '391760' },
    menu: [
      {
        category: 'Thali',
        items: [
          { name: 'Gujarati Special Thali', price: 25000, isVeg: true, isBestseller: true },
          { name: 'Punjabi Thali', price: 28000, isVeg: true },
          { name: 'Mini Thali', price: 18000, isVeg: true },
        ],
      },
      {
        category: 'Starters',
        items: [
          { name: 'Paneer Tikka', price: 22000, isVeg: true, variants: [{ name: 'Half', price: 14000 }, { name: 'Full', price: 22000 }] },
          { name: 'Hara Bhara Kabab', price: 18000, isVeg: true },
          { name: 'Dhokla Platter', price: 12000, isVeg: true },
        ],
      },
      {
        category: 'Breads & Rice',
        items: [
          { name: 'Butter Tandoori Roti', price: 4000, isVeg: true },
          { name: 'Cheese Naan', price: 7000, isVeg: true },
          { name: 'Jeera Rice', price: 12000, isVeg: true },
          { name: 'Dal Fry', price: 15000, isVeg: true },
        ],
      },
    ],
  },
  {
    ownerPhone: '+919000000007',
    name: 'Pizza Junction',
    slug: 'pizza-junction',
    description: 'Wood-fired pizzas, pastas and garlic breads.',
    cuisines: ['Italian', 'Pizza', 'Fast Food'],
    costForTwo: 60000,
    isVegOnly: false,
    isOpen: true,
    avgPrepTimeMin: 30,
    ratingAvg: 4.1,
    ratingCount: 156,
    location: { type: 'Point', coordinates: [73.365, 22.305] },
    address: { line1: '5 Limda Chowkdi', city: 'Vadodara', pincode: '391760' },
    menu: [
      {
        category: 'Pizzas',
        items: [
          {
            name: 'Margherita',
            price: 29900,
            isVeg: true,
            isBestseller: true,
            variants: [{ name: 'Regular', price: 29900 }, { name: 'Large', price: 44900 }],
            addonGroups: [
              {
                name: 'Extra toppings',
                minSelect: 0,
                maxSelect: 3,
                addons: [
                  { name: 'Extra Cheese', price: 5000 },
                  { name: 'Jalapenos', price: 3000 },
                  { name: 'Olives', price: 4000 },
                ],
              },
            ],
          },
          { name: 'Farmhouse', price: 39900, isVeg: true },
          { name: 'Pepperoni', price: 49900, isVeg: false },
        ],
      },
      {
        category: 'Sides',
        items: [
          { name: 'Garlic Breadsticks', price: 14900, isVeg: true },
          { name: 'Cheesy Nachos', price: 17900, isVeg: true },
          { name: 'Potato Wedges', price: 12900, isVeg: true },
        ],
      },
      {
        category: 'Beverages',
        items: [
          { name: 'Cold Coffee', price: 9900, isVeg: true },
          { name: 'Fresh Lime Soda', price: 6900, isVeg: true },
          { name: 'Chocolate Shake', price: 12900, isVeg: true },
        ],
      },
    ],
  },
  {
    ownerPhone: '+919000000008',
    name: 'Biryani House',
    slug: 'biryani-house',
    description: 'Dum biryani, kebabs and rich Mughlai gravies.',
    cuisines: ['Mughlai', 'Biryani', 'North Indian'],
    costForTwo: 70000,
    isVegOnly: false,
    isOpen: false,
    avgPrepTimeMin: 35,
    ratingAvg: 4.5,
    ratingCount: 321,
    location: { type: 'Point', coordinates: [73.358, 22.295] },
    address: { line1: '88 Waghodia Main Road', city: 'Vadodara', pincode: '391760' },
    menu: [
      {
        category: 'Biryani',
        items: [
          {
            name: 'Hyderabadi Chicken Biryani',
            price: 34900,
            isVeg: false,
            isBestseller: true,
            variants: [{ name: 'Half', price: 21900 }, { name: 'Full', price: 34900 }],
          },
          { name: 'Mutton Dum Biryani', price: 44900, isVeg: false },
          { name: 'Veg Dum Biryani', price: 25900, isVeg: true },
        ],
      },
      {
        category: 'Kebabs',
        items: [
          { name: 'Chicken Seekh Kebab', price: 28900, isVeg: false },
          { name: 'Mutton Galouti Kebab', price: 35900, isVeg: false },
          { name: 'Veg Shami Kebab', price: 21900, isVeg: true },
        ],
      },
      {
        category: 'Curries & Breads',
        items: [
          { name: 'Butter Chicken', price: 32900, isVeg: false },
          { name: 'Paneer Butter Masala', price: 27900, isVeg: true },
          { name: 'Butter Naan', price: 5000, isVeg: true },
          { name: 'Galouti Paratha', price: 4000, isVeg: true },
        ],
      },
    ],
  },
];

async function seedRestaurants() {
  for (const spec of RESTAURANTS) {
    const owner = await User.findOne({ phone: spec.ownerPhone });
    if (!owner) {
      console.warn(`[seed] Skipping ${spec.name}: owner ${spec.ownerPhone} not found.`);
      continue;
    }

    const restaurant = await Restaurant.findOneAndUpdate(
      { slug: spec.slug },
      {
        $set: {
          owner: owner._id,
          name: spec.name,
          slug: spec.slug,
          description: spec.description,
          phone: owner.phone,
          email: owner.email,
          address: spec.address,
          location: spec.location,
          cuisines: spec.cuisines,
          costForTwo: spec.costForTwo,
          isVegOnly: spec.isVegOnly,
          logoUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
          coverUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
          status: 'approved',
          rejectReason: '',
          isOpen: spec.isOpen,
          commissionPct: 20,
          avgPrepTimeMin: spec.avgPrepTimeMin,
          packagingFee: 2000,
          minOrder: 9900,
          ratingAvg: spec.ratingAvg,
          ratingCount: spec.ratingCount,
          ratingSum: Math.round(spec.ratingAvg * spec.ratingCount),
          hours: WEEK_HOURS,
          documents: [
            { type: 'fssai', number: '12345678901234', fileUrl: '', verified: true },
            { type: 'pan', number: 'ABCDE1234F', fileUrl: '', verified: true },
          ],
          bank: {
            holderName: spec.name,
            accountNoEncrypted: encryptValue('9999000011112222'),
            ifsc: 'SBIN0001234',
            upiId: `${spec.slug}@eatly`,
          },
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    await MenuItem.deleteMany({ restaurant: restaurant._id });
    await MenuCategory.deleteMany({ restaurant: restaurant._id });

    let categoryOrder = 0;
    let itemCount = 0;
    for (const group of spec.menu) {
      const category = await MenuCategory.create({
        restaurant: restaurant._id,
        name: group.category,
        sortOrder: categoryOrder,
        isActive: true,
      });
      categoryOrder += 1;

      let itemOrder = 0;
      for (const item of group.items) {
        await MenuItem.create({
          restaurant: restaurant._id,
          category: category._id,
          name: item.name,
          description: '',
          price: item.price,
          isVeg: item.isVeg ?? true,
          isAvailable: true,
          isBestseller: item.isBestseller ?? false,
          gstPct: 5,
          sortOrder: itemOrder,
          variants: item.variants || [],
          addonGroups: item.addonGroups || [],
        });
        itemOrder += 1;
        itemCount += 1;
      }
    }

    console.log(
      `[seed] restaurant   ${spec.name.padEnd(18)} owner ${owner.phone}  (${spec.slug})  ${spec.menu.length} categories, ${itemCount} items`
    );
  }
}

async function seedRiders() {
  for (const spec of RIDERS) {
    const user = await User.findOne({ phone: spec.phone });
    if (!user) {
      console.warn(`[seed] Skipping rider ${spec.phone}: user not found.`);
      continue;
    }

    await RiderProfile.findOneAndUpdate(
      { user: user._id },
      {
        $set: {
          user: user._id,
          vehicleType: spec.vehicleType,
          vehicleNo: spec.vehicleNo,
          licenseNo: spec.licenseNo,
          kycStatus: 'approved',
          rejectReason: '',
          isOnline: false,
          location: {
            type: 'Point',
            coordinates: [RIDER_SEED_LOCATION.lng, RIDER_SEED_LOCATION.lat],
          },
          cashInHand: 0,
          bank: {
            holderName: user.name,
            accountNoEncrypted: encryptValue('9999000011112222'),
            ifsc: 'SBIN0001234',
            upiId: `${spec.phone.slice(-4)}@eatly`,
          },
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    console.log(
      `[seed] rider      ${user.name.padEnd(12)} ${user.phone}  approved, offline (${RIDER_SEED_LOCATION.label})`
    );
  }
}

async function seedCoupons() {  const pizza = await Restaurant.findOne({ slug: 'pizza-junction' }).select('_id');
  const coupons = [
    {
      code: 'WELCOME10',
      type: 'percent',
      value: 10,
      maxDiscount: 5000,
      minOrder: 19900,
      validFrom: new Date(Date.now() - 24 * 60 * 60 * 1000),
      validTo: new Date(Date.now() + 120 * 24 * 60 * 60 * 1000),
      usageLimit: 0,
      perUserLimit: 0,
      restaurant: null,
      isActive: true,
    },
    {
      code: 'FLAT50',
      type: 'flat',
      value: 5000,
      maxDiscount: null,
      minOrder: 29900,
      validFrom: new Date(Date.now() - 24 * 60 * 60 * 1000),
      validTo: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      usageLimit: 100,
      perUserLimit: 1,
      restaurant: null,
      isActive: true,
    },
    {
      code: 'PIZZA20',
      type: 'percent',
      value: 20,
      maxDiscount: 10000,
      minOrder: 24900,
      validFrom: new Date(Date.now() - 24 * 60 * 60 * 1000),
      validTo: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      usageLimit: 0,
      perUserLimit: 0,
      restaurant: pizza ? pizza._id : null,
      isActive: true,
    },
  ];

  for (const data of coupons) {
    await Coupon.findOneAndUpdate({ code: data.code }, { $set: data }, { upsert: true });
    console.log(`[seed] coupon     ${data.code.padEnd(12)} ${data.type === 'percent' ? `${data.value}% off` : `Rs ${data.value / 100} off`}`);
  }
}

async function run() {
  exitIfProduction('seed');
  console.log('[seed] Eatly seed script.');

  if (!env.mongodbUri) {
    console.log('[seed] MONGODB_URI is not set. Copy server/.env.example to server/.env and add your Atlas connection string first.');
    process.exit(0);
  }

  await connectDatabase();

  // Convert any legacy stored roles to customer (capabilities are derived).
  const { modified } = await migrateRoles();
  if (modified) console.log(`[seed] Migrated ${modified} legacy role(s) to customer.`);

  if (process.argv.includes('--reset')) {
    await mongoose.connection.dropDatabase();
    console.log('[seed] --reset: dropped the whole database (development data only).');
  }

  await ensureDefaultSettings();
  console.log('[seed] Settings: serviceRadiusKm=8, minOrder=9900 paise, delivery base Rs 25 (3 km) + Rs 8/km, platform fee Rs 5');

  for (const data of DEMO_USERS) {
    const user = await User.findOneAndUpdate(
      { phone: data.phone },
      { $set: data },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    console.log(`[seed] ${user.role.padEnd(16)} ${user.phone}  ${user.name}`);
  }

  await seedRestaurants();
  await seedRiders();
  await seedCoupons();

  await mongoose.disconnect();

  console.log('');
  console.log('[seed] Map centre (paste these into the location picker):');
  console.log(`[seed]   ${SEED_CENTER.label}  lat=${SEED_CENTER.lat}  lng=${SEED_CENTER.lng}`);
  console.log('');
  const demoOtp = process.env.DEMO_OTP || env.demoOtp || '123456';
  const restaurantByOwnerPhone = new Map(RESTAURANTS.map((spec) => [spec.ownerPhone, spec.name]));
  console.log('');
  console.log(`[seed] Done. Demo accounts (log in by phone or email with OTP ${demoOtp}; see /demo in the app):`);
  console.log('[seed]   Role                 Name                 Phone            Email                        Restaurant');
  for (const data of DEMO_USERS) {
    const restaurant = restaurantByOwnerPhone.get(data.phone) || '';
    console.log(
      `[seed]   ${data.role.padEnd(20)} ${data.name.padEnd(20)} ${data.phone.padEnd(16)} ${(data.email || '').padEnd(28)} ${restaurant}`
    );
  }
  console.log('[seed] Riders are approved and start offline (open /rider and tap Online).');
}

run().catch((error) => {
  console.error('[seed] Failed:', error);
  process.exit(1);
});
