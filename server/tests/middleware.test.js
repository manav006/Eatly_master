import { describe, expect, test, jest } from '@jest/globals';
import { requireRole, authenticate } from '../src/middleware/auth.js';

describe('requireRole middleware', () => {
  test('allows a matching role', () => {
    const next = jest.fn();
    requireRole('admin', 'customer')({ user: { role: 'admin' } }, {}, next);
    expect(next).toHaveBeenCalledWith();
  });

  test('blocks a non-matching role with 403', () => {
    const next = jest.fn();
    requireRole('admin')({ user: { role: 'customer' } }, {}, next);
    const error = next.mock.calls[0][0];
    expect(error.statusCode).toBe(403);
    expect(error.code).toBe('FORBIDDEN');
  });

  test('blocks a request with no user with 401', () => {
    const next = jest.fn();
    requireRole('admin')({}, {}, next);
    const error = next.mock.calls[0][0];
    expect(error.statusCode).toBe(401);
    expect(error.code).toBe('AUTH_REQUIRED');
  });
});

describe('authenticate middleware', () => {
  test('rejects a request without a bearer token', async () => {
    const next = jest.fn();
    await authenticate({ headers: {} }, {}, next);
    const error = next.mock.calls[0][0];
    expect(error.statusCode).toBe(401);
    expect(error.code).toBe('AUTH_REQUIRED');
  });
});
