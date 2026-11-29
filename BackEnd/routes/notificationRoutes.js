import express from 'express';
import * as notificationController from '../controllers/notificationController.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();

router.get('/', auth, notificationController.getNotifications);
router.get('/unread', auth, notificationController.getUnreadCount);
router.put('/read-all', auth, notificationController.markAllRead);
router.put('/:id/read', auth, notificationController.markRead);
router.delete('/:id', auth, notificationController.deleteNotification);

export default router;
