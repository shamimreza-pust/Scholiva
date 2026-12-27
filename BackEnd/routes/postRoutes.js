import express from "express";
import * as postController from "../controllers/postController.js";
import { auth } from "../middleware/auth.js";
import { writeLimiter } from "../middleware/rateLimits.js";

const router = express.Router();

router.get("/", auth, postController.getPosts);
router.post("/", auth, writeLimiter, postController.createPost);
router.get("/trending", auth, postController.getTrendingHashtags);
router.get("/bookmarks", auth, postController.getBookmarks);
router.get("/:id", auth, postController.getPostById);
router.put("/:id", auth, writeLimiter, postController.updatePost);
router.put("/:id/interact", auth, writeLimiter, postController.interactWithPost);
router.put("/:id/share", auth, writeLimiter, postController.sharePost);
router.put("/:id/bookmark", auth, writeLimiter, postController.toggleBookmark);
router.post("/:id/comment", auth, writeLimiter, postController.addComment);
router.delete("/:id/comment/:commentId", auth, writeLimiter, postController.deleteComment);
router.delete("/:id", auth, writeLimiter, postController.deletePost);

export default router;
