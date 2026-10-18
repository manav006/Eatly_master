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
    version: '0.4.0',
    description:
      'Food ordering and delivery marketplace API. Phase 3: customer discovery (nearby restaurants, menus, search, home feed).',
  },
  servers: [{ url: `http://localhost:5000${API_PREFIX}` }],
  tags: [
    { name: 'Health' },
    { name: 'Auth' },
    { name: 'Users' },
    { name: 'Uploads' },
    { name: 'Restaurant portal' },
    { name: 'Admin' },
    { name: 'Discovery', description: 'Public customer endpoints - no login needed to browse' },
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
          role: { type: 'string', enum: ['customer', 'restaurant_owner', 'restaurant_staff', 'rider', 'admin'] },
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
    },
  },
  paths: {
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
          200: { description: '{ cuisineChips, topRated, fastest, banners: [] }' },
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
        summary: 'Send an OTP to a phone number (rate limited)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['phone'],
                properties: { phone: { type: 'string', example: '9000000002' } },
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
                required: ['phone', 'otp'],
                properties: {
                  phone: { type: 'string', example: '9000000002' },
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
        summary: 'Update name, email, avatar or FCM token',
        security: bearer,
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  email: { type: 'string' },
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
        summary: 'Register a restaurant (status pending) and become a restaurant_owner',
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
              schema: { type: 'object', properties: { commissionPct: { type: 'number', default: 20 } } },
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
  },
};

export default swaggerDocument;
