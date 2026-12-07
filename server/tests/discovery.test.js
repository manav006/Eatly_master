import request from 'supertest';
import app from '../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from './db.js';
import { User } from '../src/modules/users/model.js';
import { Restaurant } from '../src/modules/restaurants/model.js';
import { MenuCategory, MenuItem } from '../src/modules/menu/model.js';
import { Setting } from '../src/modules/settings/model.js';
import { getSetting, ensureDefaultSettings, DEFAULT_SETTINGS } from '../src/modules/settings/service.js';
import { encryptValue } from '../src/utils/encryption.js';

const API = '/api/v1';
const CENTER = { lat: 22.3072, lng: 73.1812 };

beforeAll(async () => {
  await startTestDb();
  await Restaurant.init();
});
afterAll(stopTestDb);
beforeEach(clearTestDb);

let counter = 0;
async function makeOwner() {
  counter += 1;
  const phone = `+91991000${String(counter).padStart(4, '0')}`;
  return User.create({ phone, name: `owner ${counter}`, role: 'restaurant_owner' });
}

function dayHours(overrides = {}) {
  // Always open: open === close means 24 hours, so tests never depend on the clock.
  return ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(
    (day) => ({ day, open: '00:00', close: '00:00', isClosed: false, ...overrides })
  );
}

async function seedRestaurant(spec = {}) {
  const owner = await makeOwner();
  const restaurant = await Restaurant.create({
    owner: owner._id,
    name: 'Test Place',
    slug: `test-place-${counter}`,
    description: 'Test restaurant',
    phone: '+919999999999',
    email: 'private@eatly.test',
    address: { line1: '1 MG Road', city: 'Vadodara', pincode: '390001' },
    location: { type: 'Point', coordinates: [CENTER.lng, CENTER.lat] },
    cuisines: ['North Indian'],
    costForTwo: 40000,
    isVegOnly: false,
    logoUrl: 'https://example.com/logo.png',
    coverUrl: 'https://example.com/cover.png',
    status: 'approved',
    isOpen: true,
    avgPrepTimeMin: 20,
    commissionPct: 25,
    packagingFee: 2000,
    minOrder: 9900,
    ratingAvg: 4.2,
    ratingCount: 100,
    hours: dayHours(),
    documents: [{ type: 'fssai', number: '12345678901234', fileUrl: 'https://secret.example/doc.pdf', verified: true }],
    bank: {
      holderName: 'Secret Holder',
      accountNoEncrypted: encryptValue('9999000011112222'),
      ifsc: 'SBIN0001234',
      upiId: 'secret@upi',
    },
    ...spec,
  });
  return restaurant;
}

async function seedMenu(restaurant, { withDeleted = false } = {}) {
  const category = await MenuCategory.create({ restaurant: restaurant._id, name: 'Mains', sortOrder: 0 });
  const hiddenCategory = await MenuCategory.create({
    restaurant: restaurant._id,
    name: 'Hidden',
    sortOrder: 1,
    isActive: false,
  });
  const item = await MenuItem.create({
    restaurant: restaurant._id,
    category: category._id,
    name: 'Paneer Butter Masala',
    price: 27900,
    isVeg: true,
    isAvailable: true,
    variants: [{ name: 'Half', price: 17900 }],
    addonGroups: [
      { name: 'Extras', minSelect: 0, maxSelect: 2, addons: [{ name: 'Butter Naan', price: 5000 }] },
    ],
  });
  const unavailable = await MenuItem.create({
    restaurant: restaurant._id,
    category: category._id,
    name: 'Sold Out Curry',
    price: 19900,
    isVeg: true,
    isAvailable: false,
  });
  const deleted = await MenuItem.create({
    restaurant: restaurant._id,
    category: category._id,
    name: 'Removed Dish',
    price: 9900,
    isVeg: true,
    deletedAt: new Date(),
  });
  const hiddenItem = await MenuItem.create({
    restaurant: restaurant._id,
    category: hiddenCategory._id,
    name: 'Hidden Category Dish',
    price: 9900,
  });
  return { category, item, unavailable, deleted, hiddenItem };
}

describe('settings defaults', () => {
  test('getSetting falls back to defaults and ensureDefaultSettings persists them', async () => {
    expect(await getSetting('serviceRadiusKm')).toBe(DEFAULT_SETTINGS.serviceRadiusKm);
    expect(await getSetting('minOrder')).toBe(9900);
    expect(await getSetting('defaultCommissionPct')).toBe(20);

    await ensureDefaultSettings();
    const docs = await Setting.find({}).lean();
    expect(docs).toHaveLength(Object.keys(DEFAULT_SETTINGS).length);
    expect(await getSetting('serviceRadiusKm')).toBe(8);

    await Setting.updateOne({ key: 'serviceRadiusKm' }, { $set: { value: 5 } });
    expect(await getSetting('serviceRadiusKm')).toBe(5);
  });
});

describe('GET /restaurants - nearby list', () => {
  test('requires lat and lng', async () => {
    const res = await request(app).get(`${API}/restaurants`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('only returns approved restaurants inside the service radius', async () => {
    await seedRestaurant({ name: 'Nearby', location: { type: 'Point', coordinates: [CENTER.lng, CENTER.lat] } });
    await seedRestaurant({
      name: 'Far Away',
      location: { type: 'Point', coordinates: [72.5714, 23.0225] },
    });
    await seedRestaurant({ name: 'Pending', status: 'pending' });
    await seedRestaurant({ name: 'Suspended', status: 'suspended' });
    await seedRestaurant({ name: 'Rejected', status: 'rejected' });

    const res = await request(app).get(`${API}/restaurants?lat=${CENTER.lat}&lng=${CENTER.lng}`);
    expect(res.status).toBe(200);
    const names = res.body.data.map((r) => r.name);
    expect(names).toContain('Nearby');
    expect(names).not.toContain('Far Away');
    expect(names).not.toContain('Pending');
    expect(names).not.toContain('Suspended');
    expect(names).not.toContain('Rejected');
    expect(res.body.meta.total).toBe(1);
    expect(res.body.data[0].distanceKm).toBe(0);
    expect(res.body.data[0].etaMinutes).toBe(20);
    expect(res.body.data[0].isOpen).toBe(true);
  });

  test('filters: veg only and minimum rating', async () => {
    await seedRestaurant({ name: 'Veg Place', isVegOnly: true, ratingAvg: 3.5, ratingCount: 10 });
    await seedRestaurant({ name: 'Rated Place', isVegOnly: false, ratingAvg: 4.6, ratingCount: 50 });
    await seedRestaurant({ name: 'Low Rated', isVegOnly: true, ratingAvg: 3.1, ratingCount: 5 });

    const veg = await request(app).get(`${API}/restaurants?lat=${CENTER.lat}&lng=${CENTER.lng}&veg=true`);
    expect(veg.body.data.map((r) => r.name).sort()).toEqual(['Low Rated', 'Veg Place']);

    const rated = await request(app).get(`${API}/restaurants?lat=${CENTER.lat}&lng=${CENTER.lng}&rating=4`);
    expect(rated.body.data.map((r) => r.name)).toEqual(['Rated Place']);

    const both = await request(app).get(
      `${API}/restaurants?lat=${CENTER.lat}&lng=${CENTER.lng}&veg=true&rating=4`
    );
    expect(both.body.data).toHaveLength(0);
  });

  test('filters: cuisine and q', async () => {
    await seedRestaurant({ name: 'Pizza House', cuisines: ['Italian', 'Pizza'] });
    await seedRestaurant({ name: 'Biryani Point', cuisines: ['Biryani', 'Mughlai'] });

    const byCuisine = await request(app).get(
      `${API}/restaurants?lat=${CENTER.lat}&lng=${CENTER.lng}&cuisine=Italian`
    );
    expect(byCuisine.body.data.map((r) => r.name)).toEqual(['Pizza House']);

    const byQ = await request(app).get(`${API}/restaurants?lat=${CENTER.lat}&lng=${CENTER.lng}&q=biryani`);
    expect(byQ.body.data.map((r) => r.name)).toEqual(['Biryani Point']);
  });

  test('sorts by rating, cost and time; closed restaurants sort last', async () => {
    await seedRestaurant({
      name: 'Mid Rated',
      ratingAvg: 4.0,
      ratingCount: 10,
      costForTwo: 50000,
      avgPrepTimeMin: 25,
    });
    await seedRestaurant({
      name: 'Top Rated',
      ratingAvg: 4.8,
      ratingCount: 200,
      costForTwo: 80000,
      avgPrepTimeMin: 40,
    });
    await seedRestaurant({
      name: 'Cheapest',
      ratingAvg: 3.9,
      ratingCount: 20,
      costForTwo: 20000,
      avgPrepTimeMin: 15,
    });
    await seedRestaurant({
      name: 'Closed Place',
      ratingAvg: 5.0,
      ratingCount: 500,
      costForTwo: 10000,
      avgPrepTimeMin: 5,
      isOpen: false,
    });

    const byRating = await request(app).get(
      `${API}/restaurants?lat=${CENTER.lat}&lng=${CENTER.lng}&sort=rating`
    );
    expect(byRating.body.data.map((r) => r.name)).toEqual([
      'Top Rated',
      'Mid Rated',
      'Cheapest',
      'Closed Place',
    ]);

    const byCost = await request(app).get(
      `${API}/restaurants?lat=${CENTER.lat}&lng=${CENTER.lng}&sort=cost`
    );
    expect(byCost.body.data[0].name).toBe('Cheapest');
    expect(byCost.body.data.at(-1).name).toBe('Closed Place');

    const byTime = await request(app).get(
      `${API}/restaurants?lat=${CENTER.lat}&lng=${CENTER.lng}&sort=time`
    );
    expect(byTime.body.data[0].name).toBe('Cheapest');
    expect(byTime.body.data.at(-1).name).toBe('Closed Place');
  });

  test('respects serviceRadiusKm from settings and paginates', async () => {
    await Setting.create({ key: 'serviceRadiusKm', value: 2 });
    await seedRestaurant({
      name: 'Inside 2km',
      location: { type: 'Point', coordinates: [73.185, 22.3072] },
    });
    await seedRestaurant({
      name: 'Outside 2km',
      location: { type: 'Point', coordinates: [73.205, 22.3072] },
    });

    const res = await request(app).get(`${API}/restaurants?lat=${CENTER.lat}&lng=${CENTER.lng}`);
    expect(res.body.data.map((r) => r.name)).toEqual(['Inside 2km']);
    expect(res.body.meta.serviceRadiusKm).toBe(2);

    await Setting.updateOne({ key: 'serviceRadiusKm' }, { $set: { value: 8 } });
    const wide = await request(app).get(`${API}/restaurants?lat=${CENTER.lat}&lng=${CENTER.lng}`);
    expect(wide.body.meta.total).toBe(2);

    const page1 = await request(app).get(
      `${API}/restaurants?lat=${CENTER.lat}&lng=${CENTER.lng}&page=1&limit=1`
    );
    const page2 = await request(app).get(
      `${API}/restaurants?lat=${CENTER.lat}&lng=${CENTER.lng}&page=2&limit=1`
    );
    expect(page1.body.data).toHaveLength(1);
    expect(page2.body.data).toHaveLength(1);
    expect(page1.body.meta.totalPages).toBe(2);
  });
});

describe('GET /restaurants/:id - details', () => {
  test('returns public fields only - never documents, bank, owner, email or commission', async () => {
    const restaurant = await seedRestaurant();
    const res = await request(app).get(`${API}/restaurants/${restaurant._id}`);

    expect(res.status).toBe(200);
    const body = res.body.data;
    expect(body.name).toBe('Test Place');
    const raw = JSON.stringify(body);
    expect(raw).not.toContain('accountNoEncrypted');
    expect(raw).not.toContain('9999000011112222');
    expect(raw).not.toContain('secret@upi');
    expect(raw).not.toContain('private@eatly.test');
    expect(raw).not.toContain('12345678901234');
    expect(body).not.toHaveProperty('documents');
    expect(body).not.toHaveProperty('bank');
    expect(body).not.toHaveProperty('owner');
    expect(body).not.toHaveProperty('commissionPct');
    expect(body).not.toHaveProperty('status');
  });

  test('404 for pending, suspended or unknown ids and ignores invalid ids', async () => {
    const pending = await seedRestaurant({ status: 'pending' });
    const suspended = await seedRestaurant({ status: 'suspended' });

    expect((await request(app).get(`${API}/restaurants/${pending._id}`)).status).toBe(404);
    expect((await request(app).get(`${API}/restaurants/${suspended._id}`)).status).toBe(404);
    expect((await request(app).get(`${API}/restaurants/64b000000000000000000000`)).status).toBe(404);
    expect((await request(app).get(`${API}/restaurants/not-an-id`)).status).toBe(404);
  });

  test('includes distanceKm and etaMinutes when lat/lng are passed', async () => {
    const restaurant = await seedRestaurant({
      location: { type: 'Point', coordinates: [73.1905, 22.3155] },
    });
    const res = await request(app).get(
      `${API}/restaurants/${restaurant._id}?lat=${CENTER.lat}&lng=${CENTER.lng}`
    );
    expect(res.status).toBe(200);
    expect(res.body.data.distanceKm).toBeGreaterThan(0);
    expect(res.body.data.etaMinutes).toBeGreaterThan(res.body.data.distanceKm / 20 * 60);
  });
});

describe('GET /restaurants/:id/menu', () => {
  test('returns active categories, skips deleted items and inactive categories, keeps isAvailable', async () => {
    const restaurant = await seedRestaurant();
    const { item } = await seedMenu(restaurant);

    const res = await request(app).get(`${API}/restaurants/${restaurant._id}/menu`);
    expect(res.status).toBe(200);

    const names = res.body.data.map((c) => c.name);
    expect(names).toEqual(['Mains']);
    const items = res.body.data[0].items;
    const itemNames = items.map((i) => i.name);
    expect(itemNames).toContain('Paneer Butter Masala');
    expect(itemNames).toContain('Sold Out Curry');
    expect(itemNames).not.toContain('Removed Dish');
    expect(itemNames).not.toContain('Hidden Category Dish');

    const paneer = items.find((i) => i.id === String(item._id));
    expect(paneer.variants).toHaveLength(1);
    expect(paneer.addonGroups[0].addons[0].name).toBe('Butter Naan');
    const soldOut = items.find((i) => i.name === 'Sold Out Curry');
    expect(soldOut.isAvailable).toBe(false);
  });

  test('404 for unapproved restaurants', async () => {
    const pending = await seedRestaurant({ status: 'pending' });
    const res = await request(app).get(`${API}/restaurants/${pending._id}/menu`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('RESTAURANT_NOT_FOUND');
  });
});

describe('GET /search', () => {
  test('returns restaurants and dishes separately, inside the radius only', async () => {
    const near = await seedRestaurant({ name: 'Spice Villa', cuisines: ['Indian'] });
    await seedMenu(near);
    await seedRestaurant({
      name: 'Far Spice',
      cuisines: ['Indian'],
      location: { type: 'Point', coordinates: [72.5714, 23.0225] },
    });

    const res = await request(app).get(
      `${API}/search?q=spice&lat=${CENTER.lat}&lng=${CENTER.lng}`
    );
    expect(res.status).toBe(200);
    expect(res.body.data.restaurants.map((r) => r.name)).toEqual(['Spice Villa']);
    expect(res.body.data.dishes).toHaveLength(0);

    const dishes = await request(app).get(
      `${API}/search?q=paneer&lat=${CENTER.lat}&lng=${CENTER.lng}`
    );
    expect(dishes.body.data.dishes.map((d) => d.name)).toEqual(['Paneer Butter Masala']);
    expect(dishes.body.data.dishes[0].restaurantName).toBe('Spice Villa');
  });

  test('type=restaurants and type=dishes return only that section', async () => {
    const near = await seedRestaurant({ name: 'Spice Villa', cuisines: ['Indian'] });
    await seedMenu(near);

    const restaurantsOnly = await request(app).get(
      `${API}/search?q=spice&type=restaurants&lat=${CENTER.lat}&lng=${CENTER.lng}`
    );
    expect(restaurantsOnly.body.data.restaurants.map((r) => r.name)).toEqual(['Spice Villa']);
    expect(restaurantsOnly.body.data.dishes).toEqual([]);

    const dishesOnly = await request(app).get(
      `${API}/search?q=spice&type=dishes&lat=${CENTER.lat}&lng=${CENTER.lng}`
    );
    expect(dishesOnly.body.data.restaurants).toEqual([]);
    expect(dishesOnly.body.data.dishes.map((d) => d.name)).toEqual([]);

    const paneerDishes = await request(app).get(
      `${API}/search?q=paneer&type=dishes&lat=${CENTER.lat}&lng=${CENTER.lng}`
    );
    expect(paneerDishes.body.data.restaurants).toEqual([]);
    expect(paneerDishes.body.data.dishes.map((d) => d.name)).toEqual(['Paneer Butter Masala']);

    const badType = await request(app).get(
      `${API}/search?q=spice&type=shops&lat=${CENTER.lat}&lng=${CENTER.lng}`
    );
    expect(badType.status).toBe(400);
  });

  test('regex special characters in q do not crash', async () => {
    await seedRestaurant({ name: 'Regex Safe Cafe' });
    const res = await request(app).get(
      `${API}/search?q=(.*&lat=${CENTER.lat}&lng=${CENTER.lng}`
    );
    expect(res.status).toBe(200);
    expect(res.body.data.restaurants).toHaveLength(0);
  });
});

describe('GET /home', () => {
  test('returns cuisine chips, top rated, fastest and empty banners', async () => {
    await seedRestaurant({
      name: 'A Place',
      cuisines: ['Gujarati', 'Thali'],
      ratingAvg: 4.4,
      ratingCount: 120,
      avgPrepTimeMin: 20,
    });
    await seedRestaurant({
      name: 'B Place',
      cuisines: ['Italian', 'Pizza'],
      ratingAvg: 4.7,
      ratingCount: 300,
      avgPrepTimeMin: 35,
    });
    await seedRestaurant({ name: 'Closed Top', cuisines: ['Chinese'], ratingAvg: 5, ratingCount: 50, isOpen: false });

    const res = await request(app).get(`${API}/home?lat=${CENTER.lat}&lng=${CENTER.lng}`);
    expect(res.status).toBe(200);
    const feed = res.body.data;

    expect(feed.banners).toEqual([]);
    const chipNames = feed.cuisineChips.map((c) => c.name);
    expect(chipNames).toContain('Gujarati');
    expect(chipNames).toContain('Pizza');
    expect(feed.topRated.map((r) => r.name)).toEqual(['B Place', 'A Place']);
    expect(feed.fastest.map((r) => r.name)[0]).toBe('A Place');
    expect(feed.fastest.map((r) => r.name)).not.toContain('Closed Top');
    expect(feed.serviceRadiusKm).toBe(8);
  });
});
