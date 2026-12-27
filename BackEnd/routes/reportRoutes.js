import express from "express";
import { createReport } from "../controllers/reportController.js";
import { auth } from "../middleware/auth.js";
import { writeLimiter } from "../middleware/rateLimits.js";

const router = express.Router();

router.post("/", auth, writeLimiter, createReport);

export default router;
