import { afterEach, describe, expect, test, jest } from '@jest/globals';
import { requireAuth, requireAdmin, requireSuperAdmin, authenticate } from '../src/middleware/auth.js';

afterEach(() => {
  delete process.env.DEMO_MODE;
});

describe('requireAuth middleware', () => {
  test('allows any signed-in user', () => {
    const next = jest.fn();
    requireAuth({ user: { role: 'customer' } }, {}, next);
    expect(next).toHaveBeenCalledWith();
  });

  test('blocks a request with no user with 401', () => {
    const next = jest.fn();
    requireAuth({}, {}, next);
    const error = next.mock.calls[0][0];
    expect(error.statusCode).toBe(401);
    expect(error.code).toBe('AUTH_REQUIRED');
  });
});

describe('requireAdmin middleware', () => {
  test('allows an admin with a real email OTP session', () => {
    const next = jest.fn();
    requireAdmin({ user: { role: 'admin' }, authMethod: 'email_otp' }, {}, next);
    expect(next).toHaveBeenCalledWith();
  });

  test('blocks a non-admin with 403', () => {
    const next = jest.fn();
    requireAdmin({ user: { role: 'customer' }, authMethod: 'email_otp' }, {}, next);
    const error = next.mock.calls[0][0];
    expect(error.statusCode).toBe(403);
    expect(error.code).toBe('FORBIDDEN');
  });

  test('rejects a fixed_otp admin session in demo mode', () => {
    process.env.DEMO_MODE = 'true';
    const next = jest.fn();
    requireAdmin({ user: { role: 'admin' }, authMethod: 'fixed_otp' }, {}, next);
    const error = next.mock.calls[0][0];
    expect(error.statusCode).toBe(403);
    expect(error.code).toBe('ADMIN_REAL_LOGIN_REQUIRED');
  });

  test('allows a fixed_otp admin session in plain development', () => {
    process.env.DEMO_MODE = 'false';
    const next = jest.fn();
    requireAdmin({ user: { role: 'admin' }, authMethod: 'fixed_otp' }, {}, next);
    expect(next).toHaveBeenCalledWith();
  });

  test('requireSuperAdmin blocks plain admins', () => {
    const next = jest.fn();
    requireSuperAdmin({ user: { role: 'admin', isSuperAdmin: false }, authMethod: 'email_otp' }, {}, next);
    const error = next.mock.calls[0][0];
    expect(error.statusCode).toBe(403);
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
