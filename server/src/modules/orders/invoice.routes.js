import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { orderParamsSchema } from './schema.js';
import { getInvoice } from './invoice.service.js';

const router = Router();

// Mounted before the customer-only orders router: admins and the restaurant
// owner of the order can also read the invoice. Ownership is checked in the service.
router.get(
  '/:orderId/invoice',
  authenticate,
  validate(orderParamsSchema, 'params'),
  asyncHandler(async (req, res) => {
    const data = await getInvoice(req.user, req.params.orderId);
    res.json({ success: true, data, error: null, meta: null });
  })
);

export default router;
