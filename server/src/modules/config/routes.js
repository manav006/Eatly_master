import { Router } from 'express';
import { env, isDemoMode, currentPhoneOtpMode, currentEmailOtpMode, fixedOtpValue } from '../../config/env.js';

const router = Router();

// Public: the login screen asks which login modes this server offers.
// Only safe values are returned - never secrets or provider keys. The demo
// fixed OTP is public by design and is included only in development/demo.
router.get('/', (req, res) => {
  const phoneOtpMode = currentPhoneOtpMode();
  const emailOtpMode = currentEmailOtpMode();
  const demoMode = isDemoMode();
  const nodeEnv = process.env.NODE_ENV || env.nodeEnv;
  const showDemoOtp = phoneOtpMode === 'fixed' && (demoMode || nodeEnv !== 'production');

  res.json({
    success: true,
    data: {
      phoneOtpMode,
      emailOtpMode,
      phoneLoginEnabled: phoneOtpMode !== 'off',
      emailLoginEnabled: emailOtpMode === 'smtp',
      demoMode,
      demoOtp: showDemoOtp ? fixedOtpValue() : null,
    },
    error: null,
    meta: null,
  });
});

export default router;
