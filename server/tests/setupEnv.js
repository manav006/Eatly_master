process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.DEV_FIXED_OTP = '123456';
// Tests must not depend on the developer's server/.env (dotenv loads it when
// env.js is imported). Force known login modes here, before any app code
// runs, so dotenv cannot overwrite them. Suites that test other modes
// (emailAuth, dualLogin) switch them themselves and restore afterwards.
process.env.PHONE_OTP_MODE = 'fixed';
process.env.EMAIL_OTP_MODE = 'off';
process.env.DEMO_OTP = '123456';
// Demo login is off by default in tests (demoMode suite enables it itself).
process.env.DEMO_MODE = 'false';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.OTP_TTL_MINUTES = '5';
process.env.OTP_MAX_ATTEMPTS = '5';
process.env.MAIL_PROVIDER = 'smtp';