import cors from "cors";
import "dotenv/config";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import hpp from "hpp";
import mongoSanitize from "express-mongo-sanitize";

import authRoutes from "./routes/authRoutes.js";
import classroomRoutes from "./routes/classroomRoutes.js";
import messageRoutes from "./routes/messageRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import postRoutes from "./routes/postRoutes.js";
import quizRoutes from "./routes/quizRoutes.js";
import submissionRoutes from "./routes/submissionRoutes.js";
import userRoutes from "./routes/userRoutes.js";

const app = express();

// Running behind Netlify/Vercel proxies: trust one hop so rate limiting sees the client IP.
app.set("trust proxy", 1);

// --- SECURITY MIDDLEWARE ---

app.use(helmet());

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: "Too many requests from this IP, please try again after 15 minutes",
});

// Stricter, separate limiter for credential endpoints.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: "Too many login attempts, please try again after 15 minutes",
});

app.use("/api", apiLimiter);
app.use("/api/auth", authLimiter);

const allowedOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(",").map((origin) => origin.trim())
  : ["https://scholiva.netlify.app", "http://localhost:5173"];

app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-auth-token"],
  }),
);

app.use(express.json({ limit: "10kb" }));

// Express 5 exposes req.query through a getter with no setter, so redefine it
// instead of assigning to it. body/params are plain writable properties.
app.use((req, _res, next) => {
  if (req.body) req.body = mongoSanitize.sanitize(req.body);
  if (req.query) {
    const safeQuery = mongoSanitize.sanitize(req.query);
    Object.defineProperty(req, "query", {
      value: safeQuery,
      writable: true,
      configurable: true,
    });
  }
  next();
});

app.use(hpp());

// --- ROUTES ---
app.use("/api/auth", authRoutes);
app.use("/api/quizzes", quizRoutes);
app.use("/api/submissions", submissionRoutes);
app.use("/api/users", userRoutes);
app.use("/api/classrooms", classroomRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/messages", messageRoutes);

app.get("/", (_req, res) => {
  res.send("Quiz App API is running...");
});

app.use((_req, res) => {
  res.status(404).json({ message: "Endpoint not found" });
});

// Centralized error handler: log internally, send safe messages to clients.
app.use((err, _req, res, _next) => {
  console.error("[ERROR]", err);
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ message: "Image must be smaller than 2 MB" });
  }
  if (err.message === "Only image files are allowed") {
    return res.status(400).json({ message: err.message });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ message: "Request payload too large" });
  }
  return res.status(500).json({ message: "Internal server error" });
});

export default app;
