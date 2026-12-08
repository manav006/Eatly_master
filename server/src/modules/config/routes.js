import { Router } from 'express';
import { env } from '../../config/env.js';

const router = Router();

// Public: the login screen asks which OTP channel this server uses.
router.get('/', (req, res) => {
  const otpChannel = process.env.OTP_CHANNEL || env.otpChannel || 'fixed';
  res.json({
    success: true,
    data: {
      otpChannel,
      emailLoginEnabled: otpChannel === 'email',
      demoMode: false,
    },
    error: null,
    meta: null,
  });
});

export default router;
