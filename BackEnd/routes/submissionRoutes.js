import express from "express";
import * as submissionController from "../controllers/submissionController.js";
import { auth, checkRole } from "../middleware/auth.js";
import { writeLimiter } from "../middleware/rateLimits.js";

const router = express.Router();

router.post("/submit", auth, checkRole(["student"]), writeLimiter, submissionController.submitQuiz);
router.get("/my", auth, checkRole(["student"]), submissionController.getMySubmissions);
router.get("/my-quiz/:quizId", auth, checkRole(["student"]), submissionController.getMySubmissionByQuiz);
router.get("/details/:id", auth, submissionController.getSubmissionById);
router.get("/quiz/:quizId", auth, checkRole(["teacher"]), submissionController.getQuizSubmissions);
router.put("/:id/grade/:questionIndex", auth, checkRole(["teacher"]), writeLimiter, submissionController.gradeShortAnswer);

export default router;
