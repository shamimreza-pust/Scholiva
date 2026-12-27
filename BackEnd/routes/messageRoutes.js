import express from "express";
import * as messageController from "../controllers/messageController.js";
import { auth } from "../middleware/auth.js";
import { writeLimiter } from "../middleware/rateLimits.js";

const router = express.Router();

router.get("/", auth, messageController.getConversations);
router.post("/", auth, writeLimiter, messageController.startConversation);
router.get("/:conversationId/messages", auth, messageController.getMessages);
router.put("/:conversationId/read", auth, messageController.markConversationRead);
router.post("/:conversationId/messages", auth, writeLimiter, messageController.sendMessage);
router.delete("/:conversationId", auth, messageController.deleteConversation);

export default router;
