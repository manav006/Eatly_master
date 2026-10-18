import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { uploadLimiter } from '../../middleware/rateLimit.js';
import { runUpload } from './upload.middleware.js';
import { uploadImageController, uploadDocumentController } from './controller.js';

const router = Router();

router.use(authenticate, uploadLimiter);

router.post('/image', runUpload, uploadImageController);
router.post('/document', runUpload, uploadDocumentController);

export default router;
