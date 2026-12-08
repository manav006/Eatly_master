import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { otpRequestLimiter, authLimiter } from '../../middleware/rateLimit.js';
import {
  updateMeSchema,
  addressSchema,
  updateAddressSchema,
  acceptTermsSchema,
  deleteRequestSchema,
  requestIdentifierOtpSchema,
  verifyIdentifierOtpSchema,
} from './schema.js';
import {
  getMe,
  updateMe,
  requestIdentifierOtpController,
  verifyIdentifierOtpController,
  getAddresses,
  createAddress,
  patchAddress,
  removeAddress,
  postAcceptTerms,
  postDeleteRequest,
} from './controller.js';

const router = Router();

router.use(authenticate);

router.get('/me', getMe);
router.patch('/me', validate(updateMeSchema), updateMe);
router.post(
  '/me/identifiers/otp/request',
  otpRequestLimiter,
  validate(requestIdentifierOtpSchema),
  requestIdentifierOtpController
);
router.post(
  '/me/identifiers/otp/verify',
  authLimiter,
  validate(verifyIdentifierOtpSchema),
  verifyIdentifierOtpController
);
router.post('/me/accept-terms', validate(acceptTermsSchema), postAcceptTerms);
router.post('/me/delete-request', validate(deleteRequestSchema), postDeleteRequest);

router.get('/me/addresses', getAddresses);
router.post('/me/addresses', validate(addressSchema), createAddress);
router.patch('/me/addresses/:addressId', validate(updateAddressSchema), patchAddress);
router.delete('/me/addresses/:addressId', removeAddress);

export default router;
