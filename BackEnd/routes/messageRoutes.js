import express from 'express';
import * as messageController from '../controllers/messageController.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();

router.get('/', auth, messageController.getConversations);
router.post('/', auth, messageController.startConversation);
router.get('/:conversationId/messages', auth, messageController.getMessages);
router.post('/:conversationId/messages', auth, messageController.sendMessage);
router.delete('/:conversationId', auth, messageController.deleteConversation);

export default router;
