import { asyncHandler } from '../../utils/asyncHandler.js';
import { advanceDevOrder } from './service.js';

export const postDevAdvance = asyncHandler(async (req, res) => {
  const data = await advanceDevOrder(req.user, req.params.orderId);
  res.status(200).json({ success: true, data, error: null, meta: null });
});
