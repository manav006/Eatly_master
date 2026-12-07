import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { geocodeLimiter } from '../../middleware/rateLimit.js';
import { geocodeSearchSchema, geocodeReverseSchema } from './schema.js';
import { search, reverse } from './controller.js';

// Public: the customer searches for an address before logging in.
const router = Router();
router.use(geocodeLimiter);

router.get('/search', validate(geocodeSearchSchema, 'query'), search);
router.get('/reverse', validate(geocodeReverseSchema, 'query'), reverse);

export default router;
