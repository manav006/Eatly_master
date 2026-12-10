import { adminPaths } from './adminSwagger.js';
import { API_PREFIX } from './constants.js';

const bearer = [{ bearerAuth: [] }];

const envelope = (schema) => ({
  type: 'object',
  properties: {
    success: { type: 'boolean' },
    data: schema,
    error: {
      type: 'object',
      nullable: true,
      properties: { code: { type: 'string' }, message: { type: 'string' } },
    },
    meta: { type: 'object', nullable: true },
  },
});

const successEnvelope = (schema) =>
  envelope({
    type: 'object',
    properties: { success: { type: 'boolean' }, data: schema },
  });

export const swaggerDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Eatly API',
    version: '0.11.0',
    description:
      'Food ordering and delivery marketplace API. Phase 8: engagement - reviews and ratings, favourites, reorder, in-app notifications and invoices. Cash on delivery only.',
  },
  // Relative to wherever the docs are served, so it works locally and in production.
  servers: [{ url: API_PREFIX }],
  tags: [
    { name: 'Health' },
    { name: 'Auth' },
    { name: 'Users' },
    { name: 'Uploads' },
    { name: 'Restaurant portal' },
    { name: 'Admin' },
    { name: 'Discovery', description: 'Public customer endpoints - no login needed to browse' },
    { name: 'Cart', description: 'Customer cart (Phase 4) - one cart per customer' },
    { name: 'Coupons', description: 'Validate a coupon against the current cart' },
    { name: 'Orders', description: 'Quote, place, list, view and cancel orders (customer role)' },
    {
      name: 'Restaurant orders',
      description:
        'Restaurant order queue (restaurant owners only, own restaurant only): list, accept, reject, prepare, ready',
    },
    {
      name: 'Realtime',
      description:
        'Socket.IO on the same port as the API. Connect with auth: { token: <access token> }. Events: order:new (restaurant room), order:status ({ orderId, status, at }), order:cancelled ({ orderId, reason, at }), rider:offer (rider room), rider:delivery-assigned, order:rider-location ({ orderId, lat, lng, heading, at } - forwarded to the order customer only), admin:rider-alert (admin room), notification:new ({ id, type, title, body, data, isRead, createdAt } - to user:{userId}). Riders send rider:location { lat, lng, heading } while on a delivery.',
    },
    {
      name: 'Rider',
      description:
        'Delivery partner app (role rider). Register, upload KYC, go online, receive offers, deliver with OTP, see earnings.',
    },
    {
      name: 'Reviews',
      description: 'Rate delivered orders and read public restaurant reviews. Replies live under Restaurant portal; moderation under Admin.',
    },
    { name: 'Favourites', description: 'Saved restaurants (customer role)' },
    { name: 'Notifications', description: 'In-app notifications for every role - a user only sees their own. Deleted automatically after 30 days.' },
    { name: 'Invoices', description: 'Structured invoice data for delivered orders. Print it in the customer app.' },
    { name: 'Dev', description: 'Development-only helpers - every route returns 403 in production' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      Address: {
        type: 'object',
        properties: {
          label: { type: 'string', example: 'Home' },
          line1: { type: 'string', example: '12 MG Road' },
          line2: { type: 'string', example: '' },
          landmark: { type: 'string', example: 'Near Metro' },
          city: { type: 'string', example: 'Ahmedabad' },
          pincode: { type: 'string', example: '380001' },
          location: {
            type: 'object',
            properties: {
              type: { type: 'string', example: 'Point' },
              coordinates: {
                type: 'array',
                items: { type: 'number' },
                example: [72.5714, 23.0225],
                description: 'GeoJSON [longitude, latitude]',
              },
            },
          },
          isDefault: { type: 'boolean' },
        },
        required: ['line1', 'city', 'pincode', 'location'],
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          phone: { type: 'string', example: '+919000000002' },
          name: { type: 'string' },
          email: { type: 'string' },
          role: { type: 'string', enum: ['customer', 'admin'], description: 'Platform role only; restaurant/rider are capabilities below' },
          isSuperAdmin: { type: 'boolean' },
          capabilities: {
            type: 'object',
            description: 'Derived fresh on every response',
            properties: {
              isAdmin: { type: 'boolean' },
              isSuperAdmin: { type: 'boolean' },
              restaurant: {
                type: 'object',
                nullable: true,
                properties: {
                  id: { type: 'string' },
                  name: { type: 'string' },
                  status: { type: 'string', enum: ['pending', 'approved', 'rejected', 'suspended'] },
                },
              },
              rider: {
                type: 'object',
                nullable: true,
                properties: { status: { type: 'string', enum: ['pending', 'approved', 'rejected', 'blocked'] } },
              },
            },
          },
          areas: { type: 'array', items: { type: 'string', enum: ['customer', 'restaurant', 'rider', 'admin'] } },
          avatarUrl: { type: 'string' },
          isActive: { type: 'boolean' },
          fcmTokens: { type: 'array', items: { type: 'string' } },
          addresses: { type: 'array', items: { $ref: '#/components/schemas/Address' } },
        },
      },
      RestaurantDocument: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['fssai', 'gst', 'pan', 'bank_proof', 'other'] },
          number: { type: 'string' },
          verified: { type: 'boolean' },
          hasFile: { type: 'boolean', description: 'Owner view: a private file is attached' },
          url: { type: 'string', description: 'Admin view: temporary signed URL (10 minutes)' },
        },
      },
      Bank: {
        type: 'object',
        properties: {
          holderName: { type: 'string' },
          ifsc: { type: 'string', example: 'SBIN0001234' },
          upiId: { type: 'string' },
          accountNoMasked: { type: 'string', example: '********4321' },
          hasAccount: { type: 'boolean' },
        },
      },
      Restaurant: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string', example: 'Spice House' },
          slug: { type: 'string' },
          description: { type: 'string' },
          phone: { type: 'string' },
          email: { type: 'string' },
          address: {
            type: 'object',
            properties: {
              line1: { type: 'string' },
              city: { type: 'string' },
              pincode: { type: 'string' },
            },
          },
          location: {
            type: 'object',
            properties: {
              type: { type: 'string', example: 'Point' },
              coordinates: { type: 'array', items: { type: 'number' }, example: [73.1812, 22.3072] },
            },
          },
          cuisines: { type: 'array', items: { type: 'string' } },
          costForTwo: { type: 'integer', description: 'Paise', example: 40000 },
          isVegOnly: { type: 'boolean' },
          logoUrl: { type: 'string' },
          coverUrl: { type: 'string' },
          status: { type: 'string', enum: ['pending', 'approved', 'rejected', 'suspended'] },
          rejectReason: { type: 'string' },
          isOpen: { type: 'boolean' },
          avgPrepTimeMin: { type: 'integer' },
          commissionPct: { type: 'number', example: 20 },
          packagingFee: { type: 'integer' },
          minOrder: { type: 'integer' },
          ratingAvg: { type: 'number' },
          ratingCount: { type: 'integer' },
          hours: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                day: { type: 'string', enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] },
                open: { type: 'string', example: '09:00' },
                close: { type: 'string', example: '22:00' },
                isClosed: { type: 'boolean' },
              },
            },
          },
          documents: { type: 'array', items: { $ref: '#/components/schemas/RestaurantDocument' } },
          bank: { $ref: '#/components/schemas/Bank' },
        },
      },
      PublicRestaurant: {
        type: 'object',
        description: 'Customer-safe restaurant view. Never contains documents, bank, owner or commission data.',
        properties: {
          id: { type: 'string' },
          name: { type: 'string', example: 'Maharaja Thali' },
          slug: { type: 'string' },
          description: { type: 'string' },
          address: {
            type: 'object',
            properties: {
              line1: { type: 'string' },
              city: { type: 'string' },
              pincode: { type: 'string' },
            },
          },
          location: {
            type: 'object',
            properties: {
              type: { type: 'string', example: 'Point' },
              coordinates: { type: 'array', items: { type: 'number' }, example: [73.1812, 22.3072] },
            },
          },
          cuisines: { type: 'array', items: { type: 'string' } },
          costForTwo: { type: 'integer', description: 'Paise', example: 40000 },
          isVegOnly: { type: 'boolean' },
          logoUrl: { type: 'string' },
          coverUrl: { type: 'string' },
          avgPrepTimeMin: { type: 'integer' },
          packagingFee: { type: 'integer' },
          minOrder: { type: 'integer' },
          ratingAvg: { type: 'number', example: 4.4 },
          ratingCount: { type: 'integer', example: 214 },
          hours: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                day: { type: 'string' },
                open: { type: 'string', example: '09:00' },
                close: { type: 'string', example: '23:00' },
                isClosed: { type: 'boolean' },
              },
            },
          },
          distanceKm: { type: 'number', nullable: true, example: 1.2 },
          etaMinutes: { type: 'integer', nullable: true, example: 32 },
          isOpen: { type: 'boolean', description: 'Open right now (manual toggle AND today opening hours)' },
        },
      },
      MenuVariant: {
        type: 'object',
        properties: {
          name: { type: 'string', example: 'Large' },
          price: { type: 'integer', description: 'Paise', example: 44900 },
          isAvailable: { type: 'boolean' },
        },
      },
      MenuAddonGroup: {
        type: 'object',
        properties: {
          name: { type: 'string', example: 'Extra cheese' },
          minSelect: { type: 'integer', example: 0 },
          maxSelect: { type: 'integer', example: 2 },
          addons: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string', example: 'Mozzarella' },
                price: { type: 'integer', example: 5000 },
                isAvailable: { type: 'boolean' },
              },
            },
          },
        },
      },
      MenuCategory: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string', example: 'Pizzas' },
          sortOrder: { type: 'integer' },
          isActive: { type: 'boolean' },
        },
      },
      MenuItem: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          restaurant: { type: 'string' },
          category: { type: 'string' },
          name: { type: 'string', example: 'Margherita' },
          description: { type: 'string' },
          price: { type: 'integer', description: 'Paise', example: 29900 },
          imageUrl: { type: 'string' },
          isVeg: { type: 'boolean' },
          isAvailable: { type: 'boolean' },
          isBestseller: { type: 'boolean' },
          gstPct: { type: 'number', example: 5 },
          sortOrder: { type: 'integer' },
          variants: { type: 'array', items: { $ref: '#/components/schemas/MenuVariant' } },
          addonGroups: { type: 'array', items: { $ref: '#/components/schemas/MenuAddonGroup' } },
        },
      },
      CartLine: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          menuItem: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              isVeg: { type: 'boolean' },
              imageUrl: { type: 'string' },
            },
          },
          variant: { type: 'object', nullable: true, properties: { id: { type: 'string' }, name: { type: 'string' } } },
          addons: {
            type: 'array',
            items: {
              type: 'object',
              properties: { id: { type: 'string' }, name: { type: 'string' }, price: { type: 'integer' } },
            },
          },
          quantity: { type: 'integer', example: 2 },
          note: { type: 'string' },
          unitPrice: { type: 'integer', description: 'Paise (variant price replaces base, add-ons added)' },
          lineTotal: { type: 'integer', description: 'Paise' },
        },
      },
      CartView: {
        type: 'object',
        description: 'GET /cart returns null data when the cart is empty.',
        properties: {
          id: { type: 'string' },
          restaurant: {
            type: 'object',
            nullable: true,
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              isOpen: { type: 'boolean' },
              minOrder: { type: 'integer', description: 'Paise' },
              packagingFee: { type: 'integer', description: 'Paise' },
              avgPrepTimeMin: { type: 'integer' },
            },
          },
          items: { type: 'array', items: { $ref: '#/components/schemas/CartLine' } },
          unavailable: {
            type: 'array',
            description: 'Lines whose item/variant/addon is out of stock - must be removed before checkout.',
            items: {
              type: 'object',
              properties: { cartItemId: { type: 'string' }, name: { type: 'string' } },
            },
          },
          subtotal: { type: 'integer', description: 'Paise' },
          itemCount: { type: 'integer' },
        },
      },
      Bill: {
        type: 'object',
        description: 'All amounts in paise. total = (subtotal - discount) + deliveryFee + packagingFee + platformFee + taxes.',
        properties: {
          subtotal: { type: 'integer' },
          discount: { type: 'integer' },
          deliveryFee: { type: 'integer' },
          packagingFee: { type: 'integer' },
          platformFee: { type: 'integer' },
          taxes: { type: 'integer', description: 'Per-item GST, prorated by the discounted share' },
          total: { type: 'integer' },
        },
      },
      Quote: {
        type: 'object',
        properties: {
          restaurant: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' }, isOpen: { type: 'boolean' }, minOrder: { type: 'integer' } } },
          address: { type: 'object', properties: { id: { type: 'string' }, label: { type: 'string' }, line1: { type: 'string' } } },
          items: { type: 'array', items: { type: 'object' } },
          pricing: { $ref: '#/components/schemas/Bill' },
          coupon: { type: 'object', nullable: true, properties: { code: { type: 'string' }, discount: { type: 'integer' } } },
          distanceKm: { type: 'number' },
          etaMinutes: { type: 'integer' },
          minOrder: { type: 'integer' },
          isMinOrderMet: { type: 'boolean' },
        },
      },
      Order: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          orderNo: { type: 'string', example: 'EATLY-20261018-A1B2C3D4' },
          restaurant: { type: 'object', nullable: true, properties: { id: { type: 'string' }, name: { type: 'string' } } },
          status: {
            type: 'string',
            enum: [
              'PLACED', 'ACCEPTED', 'REJECTED',
              'PREPARING', 'READY', 'RIDER_ASSIGNED', 'PICKED_UP', 'DELIVERED', 'CANCELLED',
            ],
          },
          total: { type: 'integer', description: 'Paise' },
          cashToCollect: { type: 'integer', description: 'Cash the rider collects on delivery (paise)' },
          cashCollectedAt: { type: 'string', format: 'date-time', nullable: true },
          itemCount: { type: 'integer' },
          placedAt: { type: 'string', format: 'date-time' },
          items: { type: 'array', items: { type: 'object' }, description: 'Detail view only' },
          pricing: { $ref: '#/components/schemas/Bill' },
          address: { type: 'object', description: 'Detail view only - addressSnapshot' },
          timeline: {
            type: 'array',
            description: 'Detail view only',
            items: {
              type: 'object',
              properties: {
                status: { type: 'string' },
                by: { type: 'string' },
                note: { type: 'string' },
                at: { type: 'string', format: 'date-time' },
              },
            },
          },
          couponCode: { type: 'string', nullable: true },
          instructions: { type: 'string' },
          cancelReason: { type: 'string', nullable: true },
        },
      },
    },
  },
  paths: {
    ...adminPaths,
    '/restaurants': {
      get: {
        tags: ['Discovery'],
        summary: 'Nearby approved restaurants (public, no login)',
        description:
          'Uses MongoDB $geoNear on the 2dsphere index. Only status=approved restaurants within the service radius are returned. Closed restaurants are still listed, flagged isOpen=false and sorted last.',
        parameters: [
          { name: 'lat', in: 'query', required: true, schema: { type: 'number' }, example: 22.3072 },
          { name: 'lng', in: 'query', required: true, schema: { type: 'number' }, example: 73.1812 },
          { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Name or cuisine text' },
          { name: 'cuisine', in: 'query', schema: { type: 'string' }, example: 'Italian' },
          { name: 'veg', in: 'query', schema: { type: 'string', enum: ['true', 'false'] } },
          { name: 'rating', in: 'query', schema: { type: 'number' }, description: 'Minimum ratingAvg, e.g. 4' },
          {
            name: 'sort',
            in: 'query',
            schema: { type: 'string', enum: ['relevance', 'rating', 'time', 'cost'], default: 'relevance' },
            description: 'relevance = nearest, time = delivery time, cost = cost for two low to high',
          },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10, maximum: 50 } },
        ],
        responses: {
          200: {
            description:
              'Paginated restaurants with distanceKm, etaMinutes and isOpen. Envelope: { success, data, error, meta: { page, limit, total, totalPages, serviceRadiusKm } }',
          },
          400: { description: 'Validation error (lat/lng required)' },
        },
      },
    },
    '/restaurants/{id}': {
      get: {
        tags: ['Discovery'],
        summary: 'Restaurant details (public). Returns 404 unless status=approved.',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'lat', in: 'query', schema: { type: 'number' }, description: 'Optional: adds distanceKm and etaMinutes' },
          { name: 'lng', in: 'query', schema: { type: 'number' } },
        ],
        responses: {
          200: { description: 'Restaurant' },
          404: { description: 'Not found or not approved' },
        },
      },
    },
    '/restaurants/{id}/menu': {
      get: {
        tags: ['Discovery'],
        summary: 'Active menu categories with items, variants and add-on groups (public)',
        description: 'Soft-deleted items are skipped. Unavailable items are included with isAvailable=false.',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Array of categories, each with its items' },
          404: { description: 'Not found or not approved' },
        },
      },
    },
    '/search': {
      get: {
        tags: ['Discovery'],
        summary: 'Search nearby restaurants by name/cuisine and dishes by name (public)',
        parameters: [
          { name: 'q', in: 'query', required: true, schema: { type: 'string' } },
          { name: 'lat', in: 'query', required: true, schema: { type: 'number' } },
          { name: 'lng', in: 'query', required: true, schema: { type: 'number' } },
          {
            name: 'type',
            in: 'query',
            schema: { type: 'string', enum: ['all', 'restaurants', 'dishes'], default: 'all' },
            description: 'all = both sections, restaurants = only restaurants, dishes = only dishes',
          },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10, maximum: 20 } },
        ],
        responses: { 200: { description: '{ restaurants: [...], dishes: [...] }' } },
      },
    },
    '/home': {
      get: {
        tags: ['Discovery'],
        summary: 'Home feed: cuisine chips, top rated, fastest delivery, banners (public)',
        parameters: [
          { name: 'lat', in: 'query', required: true, schema: { type: 'number' } },
          { name: 'lng', in: 'query', required: true, schema: { type: 'number' } },
        ],
        responses: {
          200: { description: '{ cuisineChips, topRated, fastest, banners: [{ id, title, imageUrl, linkType, linkTarget }] (active, in-date only), serviceRadiusKm }' },
        },
      },
    },
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Service and database health',
        responses: { 200: { description: 'OK' } },
      },
    },
    '/auth/otp/request': {
      post: {
        tags: ['Auth'],
        summary: 'Send an OTP to a phone number or email (exactly one; rate limited)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  phone: { type: 'string', example: '9000000002' },
                  email: { type: 'string', example: 'customer@demo.eatly.test' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'OTP stored. In development, devOtp is returned.' },
          429: { description: 'Rate limited' },
        },
      },
    },
    '/auth/otp/verify': {
      post: {
        tags: ['Auth'],
        summary: 'Verify an OTP and receive tokens',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['otp'],
                properties: {
                  phone: { type: 'string', example: '9000000002' },
                  email: { type: 'string', example: 'customer@demo.eatly.test' },
                  otp: { type: 'string', example: '123456' },
                  name: { type: 'string', example: 'Asha' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Access and refresh tokens',
            content: {
              'application/json': {
                schema: successEnvelope({
                  type: 'object',
                  properties: {
                    user: { $ref: '#/components/schemas/User' },
                    isNewUser: { type: 'boolean' },
                    accessToken: { type: 'string' },
                    refreshToken: { type: 'string' },
                  },
                }),
              },
            },
          },
          400: { description: 'Invalid or expired OTP' },
        },
      },
    },
    '/auth/demo-login': {
      post: {
        tags: ['Auth'],
        summary: 'One-click demo login (DEMO_MODE only; seeded @demo.eatly.test accounts)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['persona'],
                properties: {
                  persona: {
                    type: 'string',
                    enum: ['customer', 'restaurant-owner', 'rider'],
                    description: 'Seeded plain-customer demo accounts; never an admin',
                  },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Access and refresh tokens for the demo account' },
          404: { description: 'Demo mode is off, or the demo account was not seeded' },
        },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get the signed-in user with freshly derived capabilities',
        security: bearer,
        responses: { 200: { description: 'User with capabilities and areas' }, 401: { description: 'Not authenticated' } },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotate the refresh token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['refreshToken'],
                properties: { refreshToken: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: { description: 'New token pair' }, 401: { description: 'Invalid refresh token' } },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke a refresh token',
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { refreshToken: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Revoked' } },
      },
    },
    '/users/me': {
      get: {
        tags: ['Users'],
        summary: 'Get the signed-in user',
        security: bearer,
        responses: { 200: { description: 'Current user' }, 401: { description: 'Not authenticated' } },
      },
      patch: {
        tags: ['Users'],
        summary: 'Update name, avatar or FCM token (phone/email need the OTP-verified identifier endpoints)',
        security: bearer,
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  avatarUrl: { type: 'string' },
                  fcmToken: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Updated user' } },
      },
    },
    '/users/me/identifiers/otp/request': {
      post: {
        tags: ['Users'],
        summary: 'Send an OTP to a new phone or email to add to the signed-in account (exactly one)',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  phone: { type: 'string', example: '9000000002' },
                  email: { type: 'string', example: 'customer@demo.eatly.test' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'OTP stored' }, 400: { description: 'That login mode is disabled' } },
      },
    },
    '/users/me/identifiers/otp/verify': {
      post: {
        tags: ['Users'],
        summary: 'Verify the OTP and save the phone/email to the signed-in account (409 when already used)',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['otp'],
                properties: {
                  phone: { type: 'string' },
                  email: { type: 'string' },
                  otp: { type: 'string', example: '123456' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Updated user' }, 409: { description: 'PHONE_IN_USE / EMAIL_IN_USE' } },
      },
    },
    '/users/me/addresses': {
      get: {
        tags: ['Users'],
        summary: 'List saved addresses',
        security: bearer,
        responses: { 200: { description: 'Array of addresses' } },
      },
      post: {
        tags: ['Users'],
        summary: 'Add a saved address',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/Address' } },
          },
        },
        responses: { 201: { description: 'Updated address list' } },
      },
    },
    '/users/me/addresses/{addressId}': {
      patch: {
        tags: ['Users'],
        summary: 'Update a saved address (set default with isDefault: true)',
        security: bearer,
        parameters: [
          { name: 'addressId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Address' } } },
        },
        responses: { 200: { description: 'Updated address list' }, 404: { description: 'Not found' } },
      },
      delete: {
        tags: ['Users'],
        summary: 'Delete a saved address',
        security: bearer,
        parameters: [
          { name: 'addressId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Updated address list' }, 404: { description: 'Not found' } },
      },
    },
    '/uploads/image': {
      post: {
        tags: ['Uploads'],
        summary: 'Upload a public image (logo, cover, menu photo)',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: { file: { type: 'string', format: 'binary' } },
              },
            },
          },
        },
        responses: {
          201: { description: '{ url, publicId, format }' },
          400: { description: 'Missing file or wrong type/size' },
          429: { description: 'Rate limited' },
          503: { description: 'Cloudinary not configured' },
        },
      },
    },
    '/uploads/document': {
      post: {
        tags: ['Uploads'],
        summary: 'Upload a private KYC document (FSSAI, GST, PAN, bank proof)',
        description: 'Stored as an authenticated Cloudinary asset and never returned as a public URL.',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: { file: { type: 'string', format: 'binary' } },
              },
            },
          },
        },
        responses: {
          201: { description: '{ publicId, format, resourceType }' },
          400: { description: 'Missing file or wrong type/size' },
          503: { description: 'Cloudinary not configured' },
        },
      },
    },
    '/restaurant-portal/register': {
      post: {
        tags: ['Restaurant portal'],
        summary: 'Register a restaurant (status pending) for the signed-in account (role unchanged)',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'address', 'location', 'cuisines', 'costForTwo'],
                properties: {
                  name: { type: 'string', example: 'Spice House' },
                  phone: { type: 'string', example: '9000000011' },
                  email: { type: 'string', example: 'spice@eatly.test' },
                  description: { type: 'string' },
                  address: {
                    type: 'object',
                    properties: {
                      line1: { type: 'string' },
                      city: { type: 'string' },
                      pincode: { type: 'string' },
                    },
                  },
                  location: {
                    type: 'array',
                    items: { type: 'number' },
                    example: [73.1812, 22.3072],
                    description: 'GeoJSON [longitude, latitude]',
                  },
                  cuisines: { type: 'array', items: { type: 'string' }, example: ['North Indian'] },
                  costForTwo: { type: 'integer', description: 'Paise', example: 40000 },
                  isVegOnly: { type: 'boolean' },
                  logoUrl: { type: 'string' },
                  coverUrl: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: '{ restaurant, role }' },
          409: { description: 'Restaurant already registered for this owner' },
        },
      },
    },
    '/restaurant-portal/documents': {
      post: {
        tags: ['Restaurant portal'],
        summary: 'Attach KYC documents and bank details (account number is encrypted)',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['documents'],
                properties: {
                  documents: {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['type'],
                      properties: {
                        type: { type: 'string', enum: ['fssai', 'gst', 'pan', 'bank_proof', 'other'] },
                        number: { type: 'string' },
                        publicId: { type: 'string', description: 'publicId from POST /uploads/document' },
                        format: { type: 'string', example: 'pdf' },
                      },
                    },
                  },
                  bank: {
                    type: 'object',
                    properties: {
                      holderName: { type: 'string' },
                      accountNo: { type: 'string' },
                      ifsc: { type: 'string' },
                      upiId: { type: 'string' },
                    },
                  },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Updated restaurant' }, 400: { description: 'FSSAI is required' } },
      },
    },
    '/restaurant-portal/me': {
      get: {
        tags: ['Restaurant portal'],
        summary: 'Get my restaurant and its status',
        security: bearer,
        responses: { 200: { description: 'Restaurant' }, 404: { description: 'Not registered yet' } },
      },
      patch: {
        tags: ['Restaurant portal'],
        summary: 'Edit my restaurant details or toggle open/close',
        security: bearer,
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  description: { type: 'string' },
                  cuisines: { type: 'array', items: { type: 'string' } },
                  costForTwo: { type: 'integer' },
                  isVegOnly: { type: 'boolean' },
                  logoUrl: { type: 'string' },
                  coverUrl: { type: 'string' },
                  avgPrepTimeMin: { type: 'integer' },
                  packagingFee: { type: 'integer' },
                  minOrder: { type: 'integer' },
                  isOpen: { type: 'boolean', description: 'Only allowed when status is approved' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Updated restaurant' },
          403: { description: 'Cannot open before approval' },
        },
      },
    },
    '/restaurant-portal/hours': {
      put: {
        tags: ['Restaurant portal'],
        summary: 'Set weekly opening hours',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['hours'],
                properties: {
                  hours: {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['day', 'open', 'close'],
                      properties: {
                        day: { type: 'string', enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] },
                        open: { type: 'string', example: '09:00' },
                        close: { type: 'string', example: '22:00' },
                        isClosed: { type: 'boolean' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Updated restaurant' } },
      },
    },
    '/restaurant-portal/menu/categories': {
      get: {
        tags: ['Restaurant portal'],
        summary: 'List my menu categories',
        security: bearer,
        responses: { 200: { description: 'Array of categories' } },
      },
      post: {
        tags: ['Restaurant portal'],
        summary: 'Create a menu category',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name'],
                properties: {
                  name: { type: 'string', example: 'Pizzas' },
                  sortOrder: { type: 'integer' },
                  isActive: { type: 'boolean' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Created category' } },
      },
    },
    '/restaurant-portal/menu/categories/{categoryId}': {
      patch: {
        tags: ['Restaurant portal'],
        summary: 'Update a menu category',
        security: bearer,
        parameters: [{ name: 'categoryId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/MenuCategory' } } } },
        responses: { 200: { description: 'Updated category' }, 404: { description: 'Not found' } },
      },
      delete: {
        tags: ['Restaurant portal'],
        summary: 'Delete an empty menu category',
        security: bearer,
        parameters: [{ name: 'categoryId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Deleted' }, 400: { description: 'Category still has items' } },
      },
    },
    '/restaurant-portal/menu/items': {
      get: {
        tags: ['Restaurant portal'],
        summary: 'List my menu items (optional ?category=)',
        security: bearer,
        parameters: [{ name: 'category', in: 'query', required: false, schema: { type: 'string' } }],
        responses: { 200: { description: 'Array of items' } },
      },
      post: {
        tags: ['Restaurant portal'],
        summary: 'Create a menu item with variants and add-on groups',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['category', 'name', 'price'],
                properties: {
                  category: { type: 'string' },
                  name: { type: 'string', example: 'Margherita' },
                  description: { type: 'string' },
                  price: { type: 'integer', description: 'Paise', example: 29900 },
                  imageUrl: { type: 'string' },
                  isVeg: { type: 'boolean' },
                  isAvailable: { type: 'boolean' },
                  isBestseller: { type: 'boolean' },
                  gstPct: { type: 'number' },
                  sortOrder: { type: 'integer' },
                  variants: { type: 'array', items: { $ref: '#/components/schemas/MenuVariant' } },
                  addonGroups: { type: 'array', items: { $ref: '#/components/schemas/MenuAddonGroup' } },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Created item' } },
      },
    },
    '/restaurant-portal/menu/items/{itemId}': {
      patch: {
        tags: ['Restaurant portal'],
        summary: 'Update a menu item (price, stock toggle, variants, add-ons)',
        security: bearer,
        parameters: [{ name: 'itemId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/MenuItem' } } } },
        responses: { 200: { description: 'Updated item' }, 404: { description: 'Not found' } },
      },
      delete: {
        tags: ['Restaurant portal'],
        summary: 'Soft-delete a menu item',
        security: bearer,
        parameters: [{ name: 'itemId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Deleted' } },
      },
    },
    '/admin/restaurants': {
      get: {
        tags: ['Admin'],
        summary: 'List restaurants by status with pagination',
        security: bearer,
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['pending', 'approved', 'rejected', 'suspended'] } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
        ],
        responses: { 200: { description: 'Array of restaurants with meta pagination' } },
      },
    },
    '/admin/restaurants/{restaurantId}': {
      get: {
        tags: ['Admin'],
        summary: 'Review one restaurant with temporary signed document links',
        security: bearer,
        parameters: [{ name: 'restaurantId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Restaurant' }, 404: { description: 'Not found' } },
      },
    },
    '/admin/restaurants/{restaurantId}/approve': {
      patch: {
        tags: ['Admin'],
        summary: 'Approve a restaurant and set commission %',
        security: bearer,
        parameters: [{ name: 'restaurantId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: { type: 'object', properties: { commissionPct: { type: 'number', minimum: 0, maximum: 50, description: 'Defaults to the current defaultCommissionPct setting' } } },
            },
          },
        },
        responses: { 200: { description: 'Approved restaurant' } },
      },
    },
    '/admin/restaurants/{restaurantId}/reject': {
      patch: {
        tags: ['Admin'],
        summary: 'Reject a restaurant with a reason',
        security: bearer,
        parameters: [{ name: 'restaurantId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['reason'], properties: { reason: { type: 'string' } } },
            },
          },
        },
        responses: { 200: { description: 'Rejected restaurant' }, 400: { description: 'Reason required' } },
      },
    },
    '/admin/restaurants/{restaurantId}/suspend': {
      patch: {
        tags: ['Admin'],
        summary: 'Suspend a restaurant',
        security: bearer,
        parameters: [{ name: 'restaurantId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Suspended restaurant' } },
      },
    },
    '/cart': {
      get: {
        tags: ['Cart'],
        summary: 'Get my cart (fresh menu prices, plus any unavailable lines)',
        security: bearer,
        responses: {
          200: {
            description: 'CartView, or data: null when the cart is empty',
            content: {
              'application/json': {
                schema: envelope({ $ref: '#/components/schemas/CartView' }),
              },
            },
          },
          401: { description: 'Not authenticated' },
        },
      },
    },
    '/cart/items': {
      post: {
        tags: ['Cart'],
        summary: 'Add an item (dedupes identical variant/add-on/note configurations)',
        description:
          'Variant price replaces the base price; add-on prices are added. Adding from another restaurant fails with 409 CART_RESTAURANT_MISMATCH.',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['restaurantId', 'menuItemId', 'quantity'],
                properties: {
                  restaurantId: { type: 'string' },
                  menuItemId: { type: 'string' },
                  variantId: { type: 'string', nullable: true },
                  addons: { type: 'array', items: { type: 'string' } },
                  quantity: { type: 'integer', minimum: 1, maximum: 20 },
                  note: { type: 'string', maxLength: 120 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Updated CartView' },
          400: { description: 'Variant/add-on unavailable, min/max select violated' },
          409: { description: 'CART_RESTAURANT_MISMATCH - clear the cart first' },
        },
      },
    },
    '/cart/items/{cartItemId}': {
      patch: {
        tags: ['Cart'],
        summary: 'Change quantity (1-20)',
        security: bearer,
        parameters: [{ name: 'cartItemId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['quantity'], properties: { quantity: { type: 'integer', minimum: 1, maximum: 20 } } },
            },
          },
        },
        responses: { 200: { description: 'Updated CartView' }, 404: { description: 'Not found' } },
      },
      delete: {
        tags: ['Cart'],
        summary: 'Remove a line (the cart document is deleted when empty)',
        security: bearer,
        parameters: [{ name: 'cartItemId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Updated CartView or data: null' } },
      },
    },
    '/cart/clear': {
      post: {
        tags: ['Cart'],
        summary: 'Empty the whole cart',
        security: bearer,
        responses: { 200: { description: 'data: null' } },
      },
    },
    '/coupons/validate': {
      post: {
        tags: ['Coupons'],
        summary: 'Check a coupon code against my current cart',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['code'], properties: { code: { type: 'string', example: 'WELCOME10' } } },
            },
          },
        },
        responses: {
          200: { description: '{ coupon: { code, type, value, maxDiscount, minOrder, restaurant, discount } }' },
          400: {
            description:
              'COUPON_NOT_FOUND / COUPON_INACTIVE / COUPON_NOT_STARTED / COUPON_EXPIRED / COUPON_MIN_ORDER / COUPON_RESTAURANT / COUPON_USAGE_LIMIT / COUPON_USER_LIMIT',
          },
          404: { description: 'CART_EMPTY - nothing to validate against' },
        },
      },
    },
    '/restaurant-portal/orders': {
      get: {
        tags: ['Restaurant orders'],
        summary: 'List my restaurant orders (newest first, paginated)',
        security: bearer,
        parameters: [
          {
            name: 'status',
            in: 'query',
            schema: {
              type: 'string',
              enum: [
                'PLACED',
                'ACCEPTED',
                'PREPARING',
                'READY',
                'RIDER_ASSIGNED',
                'PICKED_UP',
                'DELIVERED',
                'CANCELLED',
                'REJECTED',
              ],
            },
          },
          { name: 'from', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'to', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20, maximum: 50 } },
        ],
        responses: {
          200: {
            description:
              '{ items: Order[], meta: { page, limit, total, totalPages, acceptTimeoutMin } }',
          },
        },
      },
    },
    '/restaurant-portal/orders/{orderId}': {
      get: {
        tags: ['Restaurant orders'],
        summary: 'One of my restaurant orders',
        security: bearer,
        parameters: [{ name: 'orderId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Order with items, pricing, address, instructions and timeline' },
          404: { description: 'ORDER_NOT_FOUND (also when it belongs to another restaurant)' },
        },
      },
    },
    '/restaurant-portal/orders/{orderId}/accept': {
      post: {
        tags: ['Restaurant orders'],
        summary: 'Accept a PLACED order and set the prep time',
        security: bearer,
        parameters: [{ name: 'orderId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['prepTimeMin'],
                properties: { prepTimeMin: { type: 'integer', minimum: 1, maximum: 120, example: 20 } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Order is now ACCEPTED' },
          409: { description: 'INVALID_STATUS_TRANSITION - the order is not PLACED anymore' },
        },
      },
    },
    '/restaurant-portal/orders/{orderId}/reject': {
      post: {
        tags: ['Restaurant orders'],
        summary: 'Reject a PLACED order with a reason',
        security: bearer,
        parameters: [{ name: 'orderId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['reason'],
                properties: { reason: { type: 'string', maxLength: 200, example: 'Out of ingredients' } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Order is now REJECTED' },
          409: { description: 'INVALID_STATUS_TRANSITION' },
        },
      },
    },
    '/restaurant-portal/orders/{orderId}/preparing': {
      post: {
        tags: ['Restaurant orders'],
        summary: 'Mark an ACCEPTED order as PREPARING',
        security: bearer,
        parameters: [{ name: 'orderId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Order is now PREPARING' },
          409: { description: 'INVALID_STATUS_TRANSITION' },
        },
      },
    },
    '/restaurant-portal/orders/{orderId}/ready': {
      post: {
        tags: ['Restaurant orders'],
        summary: 'Mark a PREPARING order as READY for pickup',
        security: bearer,
        parameters: [{ name: 'orderId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Order is now READY' },
          409: { description: 'INVALID_STATUS_TRANSITION' },
        },
      },
    },
    '/dev/orders/{orderId}/advance': {
      post: {
        tags: ['Dev'],
        summary: 'DEV ONLY: move an order READY -> PICKED_UP -> DELIVERED (one step per call)',
        description:
          'Available only when NODE_ENV is not production (returns 403 DEV_ONLY otherwise). The caller must own the order or be an admin. On DELIVERED it sets deliveredAt and cashCollectedAt.',
        security: bearer,
        parameters: [{ name: 'orderId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Order advanced one step' },
          403: { description: 'DEV_ONLY in production' },
          409: { description: 'DEV_ADVANCE_NOT_ALLOWED - the order is not READY or PICKED_UP' },
        },
      },
    },
    '/rider/register': {
      post: {
        tags: ['Rider'],
        summary: 'Register as a delivery partner (creates a pending KYC profile, upgrades the role to rider)',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['vehicleType', 'vehicleNo', 'licenseNo'],
                properties: {
                  vehicleType: { type: 'string', enum: ['bike', 'scooter', 'cycle', 'car'] },
                  vehicleNo: { type: 'string', example: 'GJ-06-AB-1234' },
                  licenseNo: { type: 'string', example: 'GJ0620200001' },
                  bank: {
                    type: 'object',
                    properties: {
                      holderName: { type: 'string' },
                      accountNo: { type: 'string' },
                      ifsc: { type: 'string' },
                      upiId: { type: 'string' },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          201: { description: '{ profile, role }' },
          409: { description: 'RIDER_EXISTS' },
        },
      },
    },
    '/rider/kyc': {
      post: {
        tags: ['Rider'],
        summary: 'Upload or replace KYC documents (selfie, licence, vehicle RC, ID proof)',
        description:
          'Upload the files first with POST /uploads/document (private), then send the returned publicId and format here. A rejected rider becomes pending again after resubmitting.',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['documents'],
                properties: {
                  documents: {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['type', 'publicId', 'format'],
                      properties: {
                        type: {
                          type: 'string',
                          enum: ['selfie', 'licence', 'vehicle_rc', 'id_proof', 'other'],
                        },
                        number: { type: 'string' },
                        publicId: { type: 'string' },
                        format: { type: 'string', example: 'jpg' },
                      },
                    },
                  },
                  bank: {
                    type: 'object',
                    properties: {
                      holderName: { type: 'string' },
                      accountNo: { type: 'string' },
                      ifsc: { type: 'string' },
                      upiId: { type: 'string' },
                    },
                  },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Updated rider profile' } },
      },
    },
    '/rider/me': {
      get: {
        tags: ['Rider'],
        summary: 'My rider profile and KYC status',
        security: bearer,
        responses: { 200: { description: 'Rider profile' }, 404: { description: 'RIDER_PROFILE_NOT_FOUND' } },
      },
    },
    '/rider/status': {
      patch: {
        tags: ['Rider'],
        summary: 'Go online or offline (approved riders only)',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['isOnline'],
                properties: { isOnline: { type: 'boolean' } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Updated profile' },
          403: { description: 'RIDER_NOT_APPROVED' },
        },
      },
    },
    '/rider/location': {
      post: {
        tags: ['Rider'],
        summary: 'Send my GPS position (GeoJSON [lng, lat] is stored; rate limited)',
        description: 'The same ping can be sent over Socket.IO as rider:location while on a delivery.',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['lat', 'lng'],
                properties: {
                  lat: { type: 'number', example: 22.3 },
                  lng: { type: 'number', example: 73.36 },
                  heading: { type: 'number', example: 90 },
                },
              },
            },
          },
        },
        responses: { 200: { description: '{ ok: true }' }, 429: { description: 'RATE_LIMITED' } },
      },
    },
    '/rider/offers': {
      get: {
        tags: ['Rider'],
        summary: 'My current pending delivery offer (or null)',
        security: bearer,
        responses: {
          200: {
            description:
              '{ deliveryId, expiresAt, distanceKm, earning, order: { orderNo, cashToCollect, restaurant, dropAddress } } or null',
          },
        },
      },
    },
    '/rider/offers/{deliveryId}/accept': {
      post: {
        tags: ['Rider'],
        summary: 'Accept an offer (assigns me to the order)',
        security: bearer,
        parameters: [{ name: 'deliveryId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'The active delivery' },
          409: { description: 'OFFER_NOT_AVAILABLE - expired or taken' },
        },
      },
    },
    '/rider/offers/{deliveryId}/decline': {
      post: {
        tags: ['Rider'],
        summary: 'Decline an offer (the delivery is offered to the next rider)',
        security: bearer,
        parameters: [{ name: 'deliveryId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: '{ declined: true }' }, 409: { description: 'OFFER_NOT_AVAILABLE' } },
      },
    },
    '/rider/deliveries/active': {
      get: {
        tags: ['Rider'],
        summary: 'My current delivery with restaurant and customer details',
        security: bearer,
        responses: { 200: { description: 'Delivery with order, items, addresses, cash to collect - or null' } },
      },
    },
    '/rider/deliveries': {
      get: {
        tags: ['Rider'],
        summary: 'My delivery history (paginated)',
        security: bearer,
        parameters: [
          {
            name: 'status',
            in: 'query',
            schema: {
              type: 'string',
              enum: ['searching', 'assigned', 'reached_restaurant', 'picked_up', 'delivered', 'cancelled'],
            },
          },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10, maximum: 50 } },
        ],
        responses: { 200: { description: '{ items, meta }' } },
      },
    },
    '/rider/deliveries/{deliveryId}/reached': {
      post: {
        tags: ['Rider'],
        summary: 'I have reached the restaurant',
        security: bearer,
        parameters: [{ name: 'deliveryId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Updated delivery' }, 404: { description: 'DELIVERY_NOT_FOUND (not mine)' } },
      },
    },
    '/rider/deliveries/{deliveryId}/picked-up': {
      post: {
        tags: ['Rider'],
        summary: 'I picked up the food (the order must be READY; moves the order to PICKED_UP)',
        security: bearer,
        parameters: [{ name: 'deliveryId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Updated delivery' },
          409: { description: 'ORDER_NOT_READY' },
          404: { description: 'DELIVERY_NOT_FOUND' },
        },
      },
    },
    '/rider/deliveries/{deliveryId}/delivered': {
      post: {
        tags: ['Rider'],
        summary: 'Deliver with the customer OTP (collects cash, pays the earning, adds cash in hand)',
        security: bearer,
        parameters: [{ name: 'deliveryId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['otp'],
                properties: { otp: { type: 'string', example: '1234' } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Delivered delivery with earning' },
          400: { description: 'INVALID_DELIVERY_OTP' },
          404: { description: 'DELIVERY_NOT_FOUND' },
        },
      },
    },
    '/rider/earnings': {
      get: {
        tags: ['Rider'],
        summary: 'Today, this week, all-time earnings, cash in hand and recent deliveries',
        security: bearer,
        responses: {
          200: { description: '{ todayPaise, weekPaise, allTimePaise, cashInHand, deliveries[] }' },
        },
      },
    },
    '/admin/riders': {
      get: {
        tags: ['Admin'],
        summary: 'List delivery partners by KYC status',
        security: bearer,
        parameters: [
          {
            name: 'status',
            in: 'query',
            schema: { type: 'string', enum: ['pending', 'approved', 'rejected', 'blocked'] },
          },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10, maximum: 50 } },
        ],
        responses: { 200: { description: '{ items, meta }' } },
      },
    },
    '/admin/riders/{riderId}': {
      get: {
        tags: ['Admin'],
        summary: 'Rider review with temporary signed URLs for the KYC documents',
        security: bearer,
        parameters: [{ name: 'riderId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Rider profile' }, 404: { description: 'RIDER_NOT_FOUND' } },
      },
    },
    '/admin/riders/{riderId}/approve': {
      patch: {
        tags: ['Admin'],
        summary: 'Approve a rider (they can then go online)',
        security: bearer,
        parameters: [{ name: 'riderId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Rider profile' } },
      },
    },
    '/admin/riders/{riderId}/reject': {
      patch: {
        tags: ['Admin'],
        summary: 'Reject a rider with a reason (they can resubmit documents)',
        security: bearer,
        parameters: [{ name: 'riderId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['reason'],
                properties: { reason: { type: 'string', example: 'Licence photo is blurry' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Rider profile' } },
      },
    },
    '/admin/riders/{riderId}/block': {
      patch: {
        tags: ['Admin'],
        summary: 'Block a rider',
        security: bearer,
        parameters: [{ name: 'riderId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Rider profile' } },
      },
    },
    '/orders/quote': {
      post: {
        tags: ['Orders'],
        summary: 'Price the current cart for a delivery address (no order is created)',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['addressId'],
                properties: {
                  addressId: { type: 'string' },
                  couponCode: { type: 'string', example: 'WELCOME10' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Quote with pricing, distanceKm, etaMinutes, isMinOrderMet' },
          400: { description: 'CART_EMPTY / CART_ITEM_UNAVAILABLE / OUT_OF_RADIUS / RESTAURANT_UNAVAILABLE' },
          404: { description: 'ADDRESS_NOT_FOUND' },
        },
      },
    },
    '/orders': {
      post: {
        tags: ['Orders'],
        summary: 'Place a cash-on-delivery order',
        description:
          'Creates the order directly in PLACED with cashToCollect equal to the server-calculated total, then clears the cart.',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['addressId'],
                properties: {
                  addressId: { type: 'string' },
                  couponCode: { type: 'string' },
                  instructions: { type: 'string', maxLength: 200 },
                },
              },
            },
          },
        },
        responses: {
          201: { description: '{ order: Order }' },
          400: { description: 'MIN_ORDER_NOT_MET / CART_ITEM_UNAVAILABLE / OUT_OF_RADIUS' },
        },
      },
      get: {
        tags: ['Orders'],
        summary: 'List my orders (newest first, paginated)',
        security: bearer,
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10, maximum: 50 } },
        ],
        responses: { 200: { description: '{ items: Order[], meta: { page, limit, total, totalPages } }' } },
      },
    },
    '/orders/{orderId}': {
      get: {
        tags: ['Orders'],
        summary: 'Order detail (only the owning customer can view it)',
        security: bearer,
        parameters: [{ name: 'orderId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Order with items, pricing, address and timeline' }, 404: { description: 'Not found' } },
      },
    },
    '/orders/{orderId}/cancel': {
      post: {
        tags: ['Orders'],
        summary: 'Cancel my order (allowed only while PLACED, before the restaurant accepts)',
        security: bearer,
        parameters: [{ name: 'orderId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: { type: 'object', properties: { reason: { type: 'string' } } },
            },
          },
        },
        responses: { 200: { description: 'Cancelled order' }, 400: { description: 'CANCEL_NOT_ALLOWED' }, 404: { description: 'Not found' } },
      },
    },
    '/orders/{orderId}/reorder': {
      post: {
        tags: ['Orders'],
        summary: 'Rebuild the cart from a delivered, cancelled or rejected order using CURRENT menu prices',
        description: 'Returns { cart, warnings: { skippedItems, changedPrices, restaurantClosed } }. 409 CART_RESTAURANT_MISMATCH unless replace=true.',
        security: bearer,
        parameters: [{ name: 'orderId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: { type: 'object', properties: { replace: { type: 'boolean', default: false } } },
            },
          },
        },
        responses: { 200: { description: '{ cart, warnings }' }, 400: { description: 'REORDER_NOT_ALLOWED / RESTAURANT_UNAVAILABLE' }, 409: { description: 'CART_RESTAURANT_MISMATCH' } },
      },
    },
    '/orders/{orderId}/invoice': {
      get: {
        tags: ['Invoices'],
        summary: 'Invoice data for a delivered order (owning customer, that restaurant owner or admin)',
        security: bearer,
        parameters: [{ name: 'orderId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: '{ invoiceNo, orderNo, orderDate, deliveredDate, restaurant, customer, items, pricing, payment }' }, 404: { description: 'Not found or not yours' }, 409: { description: 'INVOICE_NOT_AVAILABLE until delivered' } },
      },
    },
    '/orders/{orderId}/review': {
      post: {
        tags: ['Reviews'],
        summary: 'Rate a delivered order (own order, once, within reviewWindowDays)',
        security: bearer,
        parameters: [{ name: 'orderId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['restaurantRating'],
                properties: {
                  restaurantRating: { type: 'integer', minimum: 1, maximum: 5 },
                  riderRating: { type: 'integer', minimum: 1, maximum: 5, description: 'Only when the order had a rider' },
                  comment: { type: 'string', maxLength: 500 },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Created review' }, 400: { description: 'REVIEW_NOT_ALLOWED / REVIEW_WINDOW_CLOSED / NO_RIDER' }, 409: { description: 'REVIEW_EXISTS' } },
      },
    },
    '/restaurants/{restaurantId}/reviews': {
      get: {
        tags: ['Reviews'],
        summary: 'Public restaurant reviews (newest first, hidden reviews excluded, masked customer names)',
        parameters: [
          { name: 'restaurantId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10, maximum: 50 } },
        ],
        responses: { 200: { description: '{ items: Review[], meta: { page, limit, total, totalPages, ratingAvg, ratingCount } }' } },
      },
    },
    '/restaurant-portal/reviews': {
      get: {
        tags: ['Restaurant portal'],
        summary: 'Own restaurant reviews with the current average and count',
        security: bearer,
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10, maximum: 50 } },
        ],
        responses: { 200: { description: '{ summary: { ratingAvg, ratingCount }, items: Review[] }' } },
      },
    },
    '/restaurant-portal/reviews/{id}/reply': {
      post: {
        tags: ['Restaurant portal'],
        summary: 'Reply to a review on your own restaurant (editable, max 300 characters)',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['reply'], properties: { reply: { type: 'string', maxLength: 300 } } } } } },
        responses: { 200: { description: 'Updated review' }, 404: { description: 'Review not on your restaurant' } },
      },
    },
    '/favorites': {
      get: {
        tags: ['Favourites'],
        summary: 'My favourite restaurants that are still approved (same shape as the nearby list)',
        security: bearer,
        parameters: [
          { name: 'lat', in: 'query', schema: { type: 'number' } },
          { name: 'lng', in: 'query', schema: { type: 'number' } },
        ],
        responses: { 200: { description: 'PublicRestaurant[] with isFavorite=true' } },
      },
    },
    '/favorites/{restaurantId}': {
      post: {
        tags: ['Favourites'],
        summary: 'Add a restaurant to favourites (idempotent)',
        security: bearer,
        parameters: [{ name: 'restaurantId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: '{ restaurantId, isFavorite: true }' } },
      },
      delete: {
        tags: ['Favourites'],
        summary: 'Remove a restaurant from favourites (idempotent)',
        security: bearer,
        parameters: [{ name: 'restaurantId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: '{ restaurantId, isFavorite: false }' } },
      },
    },
    '/notifications': {
      get: {
        tags: ['Notifications'],
        summary: 'My notifications, newest first',
        security: bearer,
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20, maximum: 50 } },
          { name: 'unread', in: 'query', schema: { type: 'boolean' } },
        ],
        responses: { 200: { description: '{ items: Notification[], meta: { page, limit, total, totalPages, unreadCount } }' } },
      },
    },
    '/notifications/unread-count': {
      get: {
        tags: ['Notifications'],
        summary: 'Unread notification count for the badge',
        security: bearer,
        responses: { 200: { description: '{ count }' } },
      },
    },
    '/notifications/{id}/read': {
      patch: {
        tags: ['Notifications'],
        summary: 'Mark one of my notifications as read',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Updated notification' }, 404: { description: 'Not yours or missing' } },
      },
    },
    '/notifications/read-all': {
      post: {
        tags: ['Notifications'],
        summary: 'Mark all my notifications as read',
        security: bearer,
        responses: { 200: { description: '{ updated }' } },
      },
    },
    '/users/me/accept-terms': {
      post: {
        tags: ['Users'],
        summary: 'Accept the Terms of Use and Privacy Policy (stored with a version)',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['version'],
                properties: { version: { type: 'string', example: '2026-12-07' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Updated user with acceptedTermsAt and acceptedTermsVersion' } },
      },
    },
    '/users/me/delete-request': {
      post: {
        tags: ['Users'],
        summary: 'Request account deletion (an admin reviews it first)',
        security: bearer,
        requestBody: {
          content: {
            'application/json': {
              schema: { type: 'object', properties: { reason: { type: 'string', maxLength: 300 } } },
            },
          },
        },
        responses: { 200: { description: '{ requestedAt, reason }' } },
      },
    },
    '/geocode/search': {
      get: {
        tags: ['Discovery'],
        summary: 'Address search proxy (cached, rate limited, provider set by GEOCODING_PROVIDER_URL)',
        parameters: [{ name: 'q', in: 'query', required: true, schema: { type: 'string', minLength: 3 } }],
        responses: { 200: { description: '[{ lat, lng, label }]' }, 429: { description: 'RATE_LIMITED' } },
      },
    },
    '/geocode/reverse': {
      get: {
        tags: ['Discovery'],
        summary: 'Reverse geocode proxy (cached, rate limited)',
        parameters: [
          { name: 'lat', in: 'query', required: true, schema: { type: 'number' } },
          { name: 'lng', in: 'query', required: true, schema: { type: 'number' } },
        ],
        responses: { 200: { description: '{ label, city, pincode }' } },
      },
    },
  },
};

export default swaggerDocument;
