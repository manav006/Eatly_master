import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { updateMeSchema, addressSchema, updateAddressSchema } from './schema.js';
import {
  getMe,
  updateMe,
  getAddresses,
  createAddress,
  patchAddress,
  removeAddress,
} from './controller.js';

const router = Router();

router.use(authenticate);

router.get('/me', getMe);
router.patch('/me', validate(updateMeSchema), updateMe);

router.get('/me/addresses', getAddresses);
router.post('/me/addresses', validate(addressSchema), createAddress);
router.patch('/me/addresses/:addressId', validate(updateAddressSchema), patchAddress);
router.delete('/me/addresses/:addressId', removeAddress);

export default router;
