import { User } from '../../src/modules/users/model.js';
import { Restaurant } from '../../src/modules/restaurants/model.js';
import { MenuCategory, MenuItem } from '../../src/modules/menu/model.js';
import { signAccessToken } from '../../src/utils/token.js';

export const CENTER = { lat: 22.3072, lng: 73.1812 };

let counter = 0;

export function dayHours(overrides = {}) {
  // Always open: open === close means 24 hours, so tests never depend on the clock.
  return ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(
    (day) => ({ day, open: '00:00', close: '00:00', isClosed: false, ...overrides })
  );
}

// Legacy role names map onto the capability model: only 'admin' is a
// stored role now; restaurant_owner/rider fixtures are plain customers
// (attach a Restaurant/RiderProfile when a test needs the capability).
export async function makeUser(role = 'customer', overrides = {}) {
  counter += 1;
  const phone = `+91998800${String(counter).padStart(4, '0')}`;
  const storedRole = role === 'admin' ? 'admin' : 'customer';
  return User.create({
    phone,
    name: `${role} ${counter}`,
    role: storedRole,
    email: `${role}${counter}@eatly.test`,
    ...overrides,
  });
}

export async function makeCustomer() {
  const user = await makeUser('customer');
  user.addresses.push({
    label: 'Home',
    line1: '101 Riverdale',
    line2: '',
    landmark: '',
    city: 'Vadodara',
    pincode: '390001',
    location: { type: 'Point', coordinates: [CENTER.lng, CENTER.lat] },
    isDefault: true,
  });
  await user.save();
  return { user, token: signAccessToken(user), addressId: String(user.addresses[0]._id) };
}

export function tokenFor(user) {
  return signAccessToken(user);
}

export async function seedRestaurant(spec = {}) {
  counter += 1;
  const owner = await makeUser('restaurant_owner');
  return Restaurant.create({
    owner: owner._id,
    name: `Place ${counter}`,
    slug: `place-${counter}`,
    description: 'Test restaurant',
    phone: '+919999999999',
    email: `owner${counter}@eatly.test`,
    address: { line1: '1 MG Road', city: 'Vadodara', pincode: '390001' },
    location: { type: 'Point', coordinates: [CENTER.lng, CENTER.lat] },
    cuisines: ['North Indian'],
    costForTwo: 40000,
    isVegOnly: false,
    status: 'approved',
    isOpen: true,
    avgPrepTimeMin: 20,
    packagingFee: 2000,
    minOrder: 9900,
    hours: dayHours(),
    ...spec,
  });
}

export async function seedMenuItem(restaurant, spec = {}) {
  counter += 1;
  const category = await MenuCategory.create({
    restaurant: restaurant._id,
    name: `Category ${counter}`,
    sortOrder: counter,
  });
  return MenuItem.create({
    restaurant: restaurant._id,
    category: category._id,
    name: `Item ${counter}`,
    description: 'Tasty test item',
    price: 10000,
    isVeg: true,
    isAvailable: true,
    gstPct: 5,
    sortOrder: 0,
    ...spec,
  });
}
