import request from 'supertest';
import app from '../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from './db.js';
import { makeCustomer, makeUser, tokenFor, seedRestaurant, seedMenuItem } from './helpers/phase4.js';

const API = '/api/v1';

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearTestDb);

async function setup() {
  const customer = await makeCustomer();
  const restaurant = await seedRestaurant();
  const plain = await seedMenuItem(restaurant, { name: 'Dal Fry', price: 15000 });
  const custom = await seedMenuItem(restaurant, {
    name: 'Paneer Tikka',
    price: 22000,
    variants: [
      { name: 'Half', price: 14000 },
      { name: 'Full', price: 22000 },
    ],
    addonGroups: [
      {
        name: 'Extras',
        minSelect: 0,
        maxSelect: 1,
        addons: [
          { name: 'Extra Paneer', price: 4000 },
          { name: 'Butter', price: 2000 },
        ],
      },
    ],
  });
  const requiredGroup = await seedMenuItem(restaurant, {
    name: 'Thali',
    price: 25000,
    addonGroups: [
      {
        name: 'Sweet',
        minSelect: 1,
        maxSelect: 1,
        addons: [
          { name: 'Gulab Jamun', price: 3000 },
          { name: 'Kheer', price: 4000 },
        ],
      },
    ],
  });
  return { ...customer, restaurant, plain, custom, requiredGroup };
}

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

describe('cart routes auth', () => {
  test('GET /cart requires a token', async () => {
    const res = await request(app).get(`${API}/cart`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AUTH_REQUIRED');
  });

  test('cart routes accept any active account (customer-first model)', async () => {
    const owner = await makeUser('restaurant_owner');
    const res = await request(app)
      .post(`${API}/cart/items`)
      .set(auth(tokenFor(owner)))
      .send({});
    // Guard passes (any active user); the empty body then fails validation.
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('cart CRUD', () => {
  test('starts empty, adds a plain item with server-computed price', async () => {
    const { token, restaurant, plain } = await setup();

    const empty = await request(app).get(`${API}/cart`).set(auth(token));
    expect(empty.status).toBe(200);
    expect(empty.body.data).toBeNull();

    const added = await request(app)
      .post(`${API}/cart/items`)
      .set(auth(token))
      .send({
        restaurantId: String(restaurant._id),
        menuItemId: String(plain._id),
        quantity: 2,
      });
    expect(added.status).toBe(201);
    expect(added.body.data.items).toHaveLength(1);
    expect(added.body.data.items[0].unitPrice).toBe(15000);
    expect(added.body.data.items[0].lineTotal).toBe(30000);
    expect(added.body.data.subtotal).toBe(30000);
    expect(added.body.data.itemCount).toBe(2);
  });

  test('unit price = variant price + add-ons (variant replaces base price)', async () => {
    const { token, restaurant, custom } = await setup();

    const added = await request(app)
      .post(`${API}/cart/items`)
      .set(auth(token))
      .send({
        restaurantId: String(restaurant._id),
        menuItemId: String(custom._id),
        variantId: String(custom.variants[1]._id),
        addons: [String(custom.addonGroups[0].addons[0]._id)],
        quantity: 1,
      });
    expect(added.status).toBe(201);
    const line = added.body.data.items[0];
    expect(line.unitPrice).toBe(22000 + 4000);
    expect(line.variant.name).toBe('Full');
    expect(line.addons).toHaveLength(1);
  });

  test('enforces add-on maxSelect and minSelect', async () => {
    const { token, restaurant, custom, requiredGroup } = await setup();

    const tooMany = await request(app)
      .post(`${API}/cart/items`)
      .set(auth(token))
      .send({
        restaurantId: String(restaurant._id),
        menuItemId: String(custom._id),
        addons: custom.addonGroups[0].addons.map((addon) => String(addon._id)),
      });
    expect(tooMany.status).toBe(400);
    expect(tooMany.body.error.code).toBe('ADDON_MAX_SELECT');

    const missingRequired = await request(app)
      .post(`${API}/cart/items`)
      .set(auth(token))
      .send({ restaurantId: String(restaurant._id), menuItemId: String(requiredGroup._id) });
    expect(missingRequired.status).toBe(400);
    expect(missingRequired.body.error.code).toBe('ADDON_MIN_SELECT');

    const withRequired = await request(app)
      .post(`${API}/cart/items`)
      .set(auth(token))
      .send({
        restaurantId: String(restaurant._id),
        menuItemId: String(requiredGroup._id),
        addons: [String(requiredGroup.addonGroups[0].addons[1]._id)],
      });
    expect(withRequired.status).toBe(201);
    expect(withRequired.body.data.items[0].unitPrice).toBe(25000 + 4000);
  });

  test('identical configuration increments quantity instead of duplicating', async () => {
    const { token, restaurant, plain } = await setup();

    for (let i = 0; i < 2; i += 1) {
      await request(app)
        .post(`${API}/cart/items`)
        .set(auth(token))
        .send({ restaurantId: String(restaurant._id), menuItemId: String(plain._id) });
    }

    const cart = await request(app).get(`${API}/cart`).set(auth(token));
    expect(cart.body.data.items).toHaveLength(1);
    expect(cart.body.data.items[0].quantity).toBe(2);
  });

  test('a different restaurant gets 409 CART_RESTAURANT_MISMATCH until cleared', async () => {
    const { token, restaurant, plain } = await setup();
    const other = await seedRestaurant();
    const otherItem = await seedMenuItem(other, { name: 'Pizza', price: 19900 });

    await request(app)
      .post(`${API}/cart/items`)
      .set(auth(token))
      .send({ restaurantId: String(restaurant._id), menuItemId: String(plain._id) });

    const clash = await request(app)
      .post(`${API}/cart/items`)
      .set(auth(token))
      .send({ restaurantId: String(other._id), menuItemId: String(otherItem._id) });
    expect(clash.status).toBe(409);
    expect(clash.body.error.code).toBe('CART_RESTAURANT_MISMATCH');

    await request(app).post(`${API}/cart/clear`).set(auth(token));

    const afterClear = await request(app)
      .post(`${API}/cart/items`)
      .set(auth(token))
      .send({ restaurantId: String(other._id), menuItemId: String(otherItem._id) });
    expect(afterClear.status).toBe(201);
    expect(afterClear.body.data.restaurant.name).toBe(other.name);
  });

  test('updates quantity, removes an item and clears the cart', async () => {
    const { token, restaurant, plain } = await setup();

    const added = await request(app)
      .post(`${API}/cart/items`)
      .set(auth(token))
      .send({ restaurantId: String(restaurant._id), menuItemId: String(plain._id) });
    const itemId = added.body.data.items[0].id;

    const patched = await request(app)
      .patch(`${API}/cart/items/${itemId}`)
      .set(auth(token))
      .send({ quantity: 5 });
    expect(patched.status).toBe(200);
    expect(patched.body.data.items[0].lineTotal).toBe(75000);

    const removed = await request(app)
      .delete(`${API}/cart/items/${itemId}`)
      .set(auth(token));
    expect(removed.status).toBe(200);
    expect(removed.body.data).toBeNull();

    const cleared = await request(app).post(`${API}/cart/clear`).set(auth(token));
    expect(cleared.status).toBe(200);
    const after = await request(app).get(`${API}/cart`).set(auth(token));
    expect(after.body.data).toBeNull();
  });

  test('rejects validation errors: bad id, zero quantity, unknown item', async () => {
    const { token, restaurant, plain } = await setup();

    const badId = await request(app)
      .post(`${API}/cart/items`)
      .set(auth(token))
      .send({ restaurantId: 'not-an-id', menuItemId: String(plain._id) });
    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe('VALIDATION_ERROR');

    const badQty = await request(app)
      .patch(`${API}/cart/items/${String(plain._id)}`)
      .set(auth(token))
      .send({ quantity: 0 });
    expect(badQty.status).toBe(400);

    const unknownItem = await request(app)
      .post(`${API}/cart/items`)
      .set(auth(token))
      .send({ restaurantId: String(restaurant._id), menuItemId: 'aaaaaaaaaaaaaaaaaaaaaaaa' });
    expect(unknownItem.status).toBe(404);
    expect(unknownItem.body.error.code).toBe('MENU_ITEM_NOT_FOUND');
  });

  test('items from another restaurant are rejected even with matching ids', async () => {
    const { token, restaurant } = await setup();
    const other = await seedRestaurant();
    const otherItem = await seedMenuItem(other, { name: 'Foreign item', price: 9900 });

    const res = await request(app)
      .post(`${API}/cart/items`)
      .set(auth(token))
      .send({ restaurantId: String(restaurant._id), menuItemId: String(otherItem._id) });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('ITEM_RESTAURANT_MISMATCH');
  });

  test('two customers cannot see each other carts', async () => {
    const first = await setup();
    const second = await makeCustomer();

    await request(app)
      .post(`${API}/cart/items`)
      .set(auth(first.token))
      .send({ restaurantId: String(first.restaurant._id), menuItemId: String(first.plain._id) });

    const otherCart = await request(app).get(`${API}/cart`).set(auth(second.token));
    expect(otherCart.body.data).toBeNull();
  });
});

describe('cart prices always come from the menu', () => {
  test('changing the menu price changes the cart subtotal', async () => {
    const { token, restaurant, plain } = await setup();

    await request(app)
      .post(`${API}/cart/items`)
      .set(auth(token))
      .send({ restaurantId: String(restaurant._id), menuItemId: String(plain._id) });

    plain.price = 18000;
    await plain.save();

    const cart = await request(app).get(`${API}/cart`).set(auth(token));
    expect(cart.body.data.items[0].unitPrice).toBe(18000);
    expect(cart.body.data.subtotal).toBe(18000);
  });
});
