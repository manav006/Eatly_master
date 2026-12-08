process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.DEV_FIXED_OTP = '123456';
// Tests must not depend on the developer's server/.env (dotenv loads it when
// env.js is imported). Force the fixed dev channel here, before any app code
// runs, so dotenv cannot overwrite it with sms/email. Suites that test other
// channels (emailAuth) switch process.env.OTP_CHANNEL themselves.
process.env.OTP_CHANNEL = 'fixed';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.OTP_TTL_MINUTES = '5';
process.env.OTP_MAX_ATTEMPTS = '5';
