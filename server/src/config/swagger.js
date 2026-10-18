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
    version: '0.2.0',
    description: 'Food ordering and delivery marketplace API. Phase 1: Auth and users.',
  },
  servers: [{ url: `http://localhost:5000${API_PREFIX}` }],
  tags: [
    { name: 'Health' },
    { name: 'Auth' },
    { name: 'Users' },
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
    },
  },
  paths: {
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
  },
};

export default swaggerDocument;
