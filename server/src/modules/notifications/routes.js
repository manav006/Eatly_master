import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { notificationsQuerySchema, notificationParamsSchema } from './schema.js';
import {
  getNotifications,
  getUnreadCountController,
  patchNotificationRead,
  postReadAll,
} from './controller.js';

const router = Router();
router.use(authenticate);

// Every role has notifications; a user only ever sees their own.
router.get('/', validate(notificationsQuerySchema, 'query'), getNotifications);
router.get('/unread-count', getUnreadCountController);
router.patch('/:id/read', validate(notificationParamsSchema, 'params'), patchNotificationRead);
router.post('/read-all', postReadAll);

export default router;
