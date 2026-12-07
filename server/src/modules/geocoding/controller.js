import { asyncHandler } from '../../utils/asyncHandler.js';
import { searchAddresses, reverseGeocode } from './service.js';

export const search = asyncHandler(async (req, res) => {
  const data = await searchAddresses(req.query.q);
  res.json({ success: true, data, error: null, meta: null });
});

export const reverse = asyncHandler(async (req, res) => {
  const data = await reverseGeocode(req.query.lat, req.query.lng);
  res.json({ success: true, data, error: null, meta: null });
});
