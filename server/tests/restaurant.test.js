import request from 'supertest';
import app from '../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from './db.js';
import { User } from '../src/modules/users/model.js';
import { Restaurant } from '../src/modules/restaurants/model.js';
import { MenuCategory, MenuItem } from '../src/modules/menu/model.js';
import { signAccessToken } from '../src/utils/token.js';

const API = '/api/v1';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

let counter = 0;
async function makeUser(role) {
  counter += 1;
  const phone = `+91990000${String(counter).padStart(4, '0')}`;
  const user = await User.create({
    phone,
    name: `${role} user`,
    role: role === 'admin' ? 'admin' : 'customer',
  });
  const token = signAccessToken(user);
  return { user, token, auth: `Bearer ${token}` };
}

function registrationPayload(overrides = {}) {
  return {
    name: 'Spice House',
    phone: '9000000011',
    email: 'spice@eatly.test',
    address: { line1: '1 MG Road', city: 'Vadodara', pincode: '390001' },
    location: [73.1812, 22.3072],
    cuisines: ['North Indian', 'Chinese'],
    costForTwo: 40000,
    isVegOnly: false,
    logoUrl: 'https://example.com/logo.png',
    coverUrl: 'https://example.com/cover.png',
    ...overrides,
  };
}

async function registerOwner(overrides = {}) {
  const owner = await makeUser('customer');
  const res = await request(app)
    .post(`${API}/restaurant-portal/register`)
    .set('Authorization', owner.auth)
    .send(registrationPayload(overrides));
  return { ...owner, restaurant: res.body.data?.restaurant, res };
}

describe('Phase 2 - restaurant registration', () => {
  test('creates a pending restaurant without changing the user role', async () => {
    const owner = await makeUser('customer');
    const res = await request(app)
      .post(`${API}/restaurant-portal/register`)
      .set('Authorization', owner.auth)
      .send(registrationPayload());

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.restaurant.status).toBe('pending');
    expect(res.body.data.role).toBeUndefined();
    expect(res.body.data.restaurant.location.coordinates).toEqual([73.1812, 22.3072]);

    const updated = await User.findById(owner.user._id);
    expect(updated.role).toBe('customer');
  });

  test('rejects a second restaurant for the same owner', async () => {
    const owner = await makeUser('customer');
    await request(app)
      .post(`${API}/restaurant-portal/register`)
      .set('Authorization', owner.auth)
      .send(registrationPayload());

    const res = await request(app)
      .post(`${API}/restaurant-portal/register`)
      .set('Authorization', owner.auth)
      .send(registrationPayload({ name: 'Second Place' }));

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('RESTAURANT_EXISTS');
  });

  test('validates the registration body', async () => {
    const owner = await makeUser('customer');
    const res = await request(app)
      .post(`${API}/restaurant-portal/register`)
      .set('Authorization', owner.auth)
      .send({ name: 'X' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('lets a customer check for their restaurant and gets 404 when none', async () => {
    const customer = await makeUser('customer');
    const res = await request(app)
      .get(`${API}/restaurant-portal/me`)
      .set('Authorization', customer.auth);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('RESTAURANT_NOT_FOUND');
  });

  test('still blocks a customer from editing a restaurant', async () => {
    const customer = await makeUser('customer');
    const res = await request(app)
      .patch(`${API}/restaurant-portal/me`)
      .set('Authorization', customer.auth)
      .send({ description: 'hack' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});

describe('Phase 2 - ownership isolation', () => {
  test('an owner cannot read or edit another restaurant menu', async () => {
    const ownerA = await registerOwner({ name: 'Restaurant A' });
    const categoryRes = await request(app)
      .post(`${API}/restaurant-portal/menu/categories`)
      .set('Authorization', ownerA.auth)
      .send({ name: 'Starters' });
    expect(categoryRes.status).toBe(201);
    const categoryId = categoryRes.body.data.id;

    const itemRes = await request(app)
      .post(`${API}/restaurant-portal/menu/items`)
      .set('Authorization', ownerA.auth)
      .send({ category: categoryId, name: 'Paneer Tikka', price: 25000 });
    expect(itemRes.status).toBe(201);
    const itemId = itemRes.body.data.id;

    const ownerB = await registerOwner({ name: 'Restaurant B' });

    const patchItem = await request(app)
      .patch(`${API}/restaurant-portal/menu/items/${itemId}`)
      .set('Authorization', ownerB.auth)
      .send({ price: 100 });
    expect(patchItem.status).toBe(404);
    expect(patchItem.body.error.code).toBe('ITEM_NOT_FOUND');

    const patchCategory = await request(app)
      .delete(`${API}/restaurant-portal/menu/categories/${categoryId}`)
      .set('Authorization', ownerB.auth);
    expect(patchCategory.status).toBe(404);
    expect(patchCategory.body.error.code).toBe('CATEGORY_NOT_FOUND');

    const meA = await Restaurant.findOne({ owner: ownerA.user._id });
    const meB = await Restaurant.findOne({ owner: ownerB.user._id });
    expect(String(meA._id)).not.toBe(String(meB._id));
    expect(meA.name).toBe('Restaurant A');
    expect(meB.name).toBe('Restaurant B');
  });
});

describe('Phase 2 - approval rules', () => {
  test('cannot open while pending, can open after approval', async () => {
    const owner = await registerOwner();

    const before = await request(app)
      .patch(`${API}/restaurant-portal/me`)
      .set('Authorization', owner.auth)
      .send({ isOpen: true });
    expect(before.status).toBe(403);
    expect(before.body.error.code).toBe('RESTAURANT_NOT_APPROVED');

    const admin = await makeUser('admin');
    const approve = await request(app)
      .patch(`${API}/admin/restaurants/${owner.restaurant.id}/approve`)
      .set('Authorization', admin.auth)
      .send({});
    expect(approve.status).toBe(200);
    expect(approve.body.data.status).toBe('approved');
    expect(approve.body.data.commissionPct).toBe(20);

    const after = await request(app)
      .patch(`${API}/restaurant-portal/me`)
      .set('Authorization', owner.auth)
      .send({ isOpen: true });
    expect(after.status).toBe(200);
    expect(after.body.data.isOpen).toBe(true);
  });

  test('a rejected restaurant becomes pending again when the owner edits it', async () => {
    const owner = await registerOwner();
    const admin = await makeUser('admin');

    const reject = await request(app)
      .patch(`${API}/admin/restaurants/${owner.restaurant.id}/reject`)
      .set('Authorization', admin.auth)
      .send({ reason: 'FSSAI certificate is unreadable.' });
    expect(reject.status).toBe(200);
    expect(reject.body.data.status).toBe('rejected');

    const edit = await request(app)
      .patch(`${API}/restaurant-portal/me`)
      .set('Authorization', owner.auth)
      .send({ description: 'Updated details ready for review.' });
    expect(edit.status).toBe(200);
    expect(edit.body.data.status).toBe('pending');
    expect(edit.body.data.rejectReason).toBe('');
  });
});

describe('Phase 2 - admin role protection', () => {
  test('blocks customers and owners from admin routes', async () => {
    const customer = await makeUser('customer');
    const customerRes = await request(app)
      .get(`${API}/admin/restaurants`)
      .set('Authorization', customer.auth);
    expect(customerRes.status).toBe(403);
    expect(customerRes.body.error.code).toBe('FORBIDDEN');

    const owner = await makeUser('restaurant_owner');
    const ownerRes = await request(app)
      .get(`${API}/admin/restaurants`)
      .set('Authorization', owner.auth);
    expect(ownerRes.status).toBe(403);
  });

  test('requires a token', async () => {
    const res = await request(app).get(`${API}/admin/restaurants`);
    expect(res.status).toBe(401);
  });

  test('lists restaurants with pagination for admins', async () => {
    await registerOwner({ name: 'One' });
    await registerOwner({ name: 'Two' });
    const admin = await makeUser('admin');

    const res = await request(app)
      .get(`${API}/admin/restaurants?status=pending&page=1&limit=1`)
      .set('Authorization', admin.auth);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.meta.total).toBe(2);
    expect(res.body.meta.page).toBe(1);
  });

  test('requires a reason to reject', async () => {
    const owner = await registerOwner();
    const admin = await makeUser('admin');
    const res = await request(app)
      .patch(`${API}/admin/restaurants/${owner.restaurant.id}/reject`)
      .set('Authorization', admin.auth)
      .send({});
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('can suspend an approved restaurant', async () => {
    const owner = await registerOwner();
    const admin = await makeUser('admin');
    await request(app)
      .patch(`${API}/admin/restaurants/${owner.restaurant.id}/approve`)
      .set('Authorization', admin.auth)
      .send({ commissionPct: 18 });

    const res = await request(app)
      .patch(`${API}/admin/restaurants/${owner.restaurant.id}/suspend`)
      .set('Authorization', admin.auth)
      .send({});
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('suspended');
  });
});

describe('Phase 2 - menu management', () => {
  test('creates categories and items with variants and add-ons, toggles stock, soft deletes', async () => {
    const owner = await registerOwner();

    const category = await request(app)
      .post(`${API}/restaurant-portal/menu/categories`)
      .set('Authorization', owner.auth)
      .send({ name: 'Pizzas', sortOrder: 1 });
    expect(category.status).toBe(201);
    const categoryId = category.body.data.id;

    const item = await request(app)
      .post(`${API}/restaurant-portal/menu/items`)
      .set('Authorization', owner.auth)
      .send({
        category: categoryId,
        name: 'Margherita',
        price: 29900,
        isVeg: true,
        variants: [
          { name: 'Regular', price: 29900 },
          { name: 'Large', price: 44900 },
        ],
        addonGroups: [
          {
            name: 'Extra cheese',
            minSelect: 0,
            maxSelect: 2,
            addons: [{ name: 'Mozzarella', price: 5000 }],
          },
        ],
      });
    expect(item.status).toBe(201);
    expect(item.body.data.variants).toHaveLength(2);
    expect(item.body.data.addonGroups[0].addons[0].price).toBe(5000);
    const itemId = item.body.data.id;

    const outOfStock = await request(app)
      .patch(`${API}/restaurant-portal/menu/items/${itemId}`)
      .set('Authorization', owner.auth)
      .send({ isAvailable: false });
    expect(outOfStock.status).toBe(200);
    expect(outOfStock.body.data.isAvailable).toBe(false);

    const blockedDelete = await request(app)
      .delete(`${API}/restaurant-portal/menu/categories/${categoryId}`)
      .set('Authorization', owner.auth);
    expect(blockedDelete.status).toBe(400);
    expect(blockedDelete.body.error.code).toBe('CATEGORY_NOT_EMPTY');

    const removeItem = await request(app)
      .delete(`${API}/restaurant-portal/menu/items/${itemId}`)
      .set('Authorization', owner.auth);
    expect(removeItem.status).toBe(200);

    const listed = await request(app)
      .get(`${API}/restaurant-portal/menu/items`)
      .set('Authorization', owner.auth);
    expect(listed.body.data).toHaveLength(0);

    const activeItems = await MenuItem.countDocuments({ deletedAt: null });
    const allItems = await MenuItem.countDocuments();
    expect(activeItems).toBe(0);
    expect(allItems).toBe(1);

    const removeCategory = await request(app)
      .delete(`${API}/restaurant-portal/menu/categories/${categoryId}`)
      .set('Authorization', owner.auth);
    expect(removeCategory.status).toBe(200);

    const remainingCategories = await MenuCategory.countDocuments();
    expect(remainingCategories).toBe(0);
  });
});

describe('Phase 2 - uploads validation', () => {
  test('requires a file', async () => {
    const owner = await makeUser('restaurant_owner');
    const res = await request(app)
      .post(`${API}/uploads/image`)
      .set('Authorization', owner.auth);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('FILE_REQUIRED');
  });

  test('rejects a file type that is not allowed', async () => {
    const owner = await makeUser('restaurant_owner');
    const res = await request(app)
      .post(`${API}/uploads/image`)
      .set('Authorization', owner.auth)
      .attach('file', Buffer.from('not an image'), { filename: 'notes.txt', contentType: 'text/plain' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_FILE_TYPE');
  });
});
