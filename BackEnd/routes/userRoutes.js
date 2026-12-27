import express from "express";
import * as userController from "../controllers/userController.js";
import * as socialController from "../controllers/socialController.js";
import { auth, checkRole } from "../middleware/auth.js";
import { writeLimiter } from "../middleware/rateLimits.js";

const router = express.Router();

router.get("/teachers", auth, userController.getTeachers);
router.get("/search", auth, userController.searchUsers);
router.get("/suggestions", auth, socialController.getSuggestions);
router.get("/profile", auth, userController.getProfile);
router.get("/learning-stats", auth, checkRole(["student"]), userController.getStudentLearningStats);
router.put("/update-profile", auth, writeLimiter, userController.uploadMiddleware, userController.updateProfile);
router.post("/connect/:id", auth, checkRole(["student"]), writeLimiter, userController.requestConnection);
router.post("/requests", auth, checkRole(["teacher"]), writeLimiter, userController.handleConnectionRequest);
router.post("/:id/follow", auth, writeLimiter, socialController.toggleFollow);
router.post("/:id/block", auth, writeLimiter, userController.toggleBlock);
router.get("/:id/followers", auth, socialController.getFollowers);
router.get("/:id/following", auth, socialController.getFollowing);
router.get("/:id/posts", auth, socialController.getUserPosts);
router.get("/:id", auth, userController.getUserById);

export default router;
