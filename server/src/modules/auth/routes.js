import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { otpRequestLimiter, authLimiter } from '../../middleware/rateLimit.js';
import {
  requestOtpController,
  verifyOtpController,
  refreshController,
  logoutController,
} from './controller.js';
import { requestOtpSchema, verifyOtpSchema, refreshSchema, logoutSchema } from './schema.js';

const router = Router();

router.post('/otp/request', otpRequestLimiter, validate(requestOtpSchema), requestOtpController);
router.post('/otp/verify', authLimiter, validate(verifyOtpSchema), verifyOtpController);
router.post('/refresh', authLimiter, validate(refreshSchema), refreshController);
router.post('/logout', validate(logoutSchema), logoutController);

export default router;
