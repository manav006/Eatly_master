import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { authenticate } from '../../middleware/auth.js';
import { otpRequestLimiter, authLimiter } from '../../middleware/rateLimit.js';
import {
  requestOtpController,
  verifyOtpController,
  demoLoginController,
  meController,
  refreshController,
  logoutController,
} from './controller.js';
import {
  requestOtpSchema,
  verifyOtpSchema,
  demoLoginSchema,
  refreshSchema,
  logoutSchema,
} from './schema.js';

const router = Router();

router.post('/otp/request', otpRequestLimiter, validate(requestOtpSchema), requestOtpController);
router.post('/otp/verify', authLimiter, validate(verifyOtpSchema), verifyOtpController);
router.post('/demo-login', authLimiter, validate(demoLoginSchema), demoLoginController);
router.get('/me', authenticate, meController);
router.post('/refresh', authLimiter, validate(refreshSchema), refreshController);
router.post('/logout', validate(logoutSchema), logoutController);

export default router;
