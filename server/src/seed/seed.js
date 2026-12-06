import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDatabase } from '../config/db.js';
import { encryptValue } from '../utils/encryption.js';
import { User } from '../modules/users/model.js';
import { Restaurant } from '../modules/restaurants/model.js';
import { MenuCategory, MenuItem } from '../modules/menu/model.js';
import { ensureDefaultSettings } from '../modules/settings/service.js';
import { Coupon } from '../modules/coupons/model.js';

const SEED_CENTER = { lat: 22.3072, lng: 73.1812, label: 'Vadodara, Gujarat' };

const DEMO_USERS = [
  { phone: '+919000000001', name: 'Eatly Admin', role: 'admin', email: 'admin@eatly.test' },
  { phone: '+919000000002', name: 'Asha Customer', role: 'customer', email: 'asha@eatly.test' },
  { phone: '+919000000003', name: 'Ravi Customer', role: 'customer', email: 'ravi@eatly.test' },
  { phone: '+919000000004', name: 'Sam Rider', role: 'rider', email: 'sam.rider@eatly.test' },
  { phone: '+919000000005', name: 'Neha Rider', role: 'rider', email: 'neha.rider@eatly.test' },
  { phone: '+919000000006', name: 'Maharaja Owner', role: 'restaurant_owner', email: 'maharaja@eatly.test' },
  { phone: '+919000000007', name: 'Pizza Owner', role: 'restaurant_owner', email: 'pizza@eatly.test' },
  { phone: '+919000000008', name: 'Biryani Owner', role: 'restaurant_owner', email: 'biryani@eatly.test' },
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
    location: { type: 'Point', coordinates: [73.1812, 22.3072] },
    address: { line1: '1 Sayaji Ganj', city: 'Vadodara', pincode: '390001' },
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
    location: { type: 'Point', coordinates: [73.1905, 22.3155] },
    address: { line1: '12 Alkapuri Road', city: 'Vadodara', pincode: '390007' },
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
    location: { type: 'Point', coordinates: [73.1725, 22.2988] },
    address: { line1: '44 Fatehgunj', city: 'Vadodara', pincode: '390002' },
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
      `[seed] restaurant   ${spec.name.padEnd(18)} (${spec.slug})  ${spec.menu.length} categories, ${itemCount} items`
    );
  }
}

async function seedCoupons() {
  const pizza = await Restaurant.findOne({ slug: 'pizza-junction' }).select('_id');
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
  console.log('[seed] Eatly seed script.');

  if (!env.mongodbUri) {
    console.log('[seed] MONGODB_URI is not set. Copy server/.env.example to server/.env and add your Atlas connection string first.');
    process.exit(0);
  }

  await connectDatabase();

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
  await seedCoupons();

  await mongoose.disconnect();

  console.log('');
  console.log('[seed] Map centre (paste these into the location picker):');
  console.log(`[seed]   ${SEED_CENTER.label}  lat=${SEED_CENTER.lat}  lng=${SEED_CENTER.lng}`);
  console.log('');
  console.log('[seed] Done. Log in with OTP 123456 in development.');
  console.log('[seed] Demo phone numbers:');
  for (const data of DEMO_USERS) {
    console.log(`[seed]   ${data.role.padEnd(16)} ${data.phone}`);
  }
}

run().catch((error) => {
  console.error('[seed] Failed:', error);
  process.exit(1);
});
