import cors from "cors";
import "dotenv/config";
import express from "express";
import helmet from "helmet";
import hpp from "hpp";
import mongoSanitize from "express-mongo-sanitize";

import { apiLimiter, authLimiter } from "./middleware/rateLimits.js";
import authRoutes from "./routes/authRoutes.js";
import classroomRoutes from "./routes/classroomRoutes.js";
import messageRoutes from "./routes/messageRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import postRoutes from "./routes/postRoutes.js";
import quizRoutes from "./routes/quizRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import submissionRoutes from "./routes/submissionRoutes.js";
import userRoutes from "./routes/userRoutes.js";

const app = express();
app.disable("x-powered-by");

// Behind a single proxy (Vercel/Netlify) trust one hop so rate limiting sees
// the real client IP. For direct VPS/Render exposure set TRUST_PROXY=false,
// otherwise clients could spoof X-Forwarded-For and bypass rate limits.
const trustProxy = process.env.TRUST_PROXY;
if (trustProxy === "false") {
  app.set("trust proxy", false);
} else if (trustProxy && /^\d+$/.test(trustProxy)) {
  app.set("trust proxy", Number(trustProxy));
} else if (trustProxy) {
  app.set("trust proxy", trustProxy);
} else {
  app.set("trust proxy", 1);
}

// --- SECURITY MIDDLEWARE ---

app.use(helmet());

const defaultOrigins = ["https://scholiva.netlify.app"];
if (process.env.NODE_ENV !== "production") {
  defaultOrigins.push("http://localhost:5173");
}
const allowedOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  : defaultOrigins;

app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-auth-token"],
  }),
);

// Health check for uptime monitors (placed before the rate limiter).
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "scholiva-api" });
});

app.use("/api", apiLimiter);
app.use("/api/auth", authLimiter);

// Quiz imports can carry 100 questions with explanations (~200 KB+), so they
// get a larger body cap than the rest of the API. Must be registered before
// the global parser (body-parser skips requests that are already parsed).
app.use("/api/quizzes", express.json({ limit: "600kb" }));
app.use(express.json({ limit: "64kb" }));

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
app.use("/api/reports", reportRoutes);

app.get("/", (_req, res) => {
  res.send("Scholiva API is running...");
});

app.use((_req, res) => {
  res.status(404).json({ message: "Endpoint not found" });
});

// Centralized error handler: map expected client errors to 4xx and only log
// unexpected failures. Internal details never reach the client.
app.use((err, _req, res, _next) => {
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ message: "Image must be smaller than 2 MB" });
  }
  if (err.message === "Only image files are allowed") {
    return res.status(400).json({ message: err.message });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ message: "Request payload too large" });
  }
  if (err.type === "entity.parse.failed" || err instanceof SyntaxError) {
    return res.status(400).json({ message: "Malformed JSON body" });
  }
  if (err.name === "MulterError") {
    return res.status(400).json({ message: "Invalid file upload" });
  }
  if (err.name === "CastError") {
    return res.status(400).json({ message: "Invalid identifier" });
  }
  if (err.name === "ValidationError") {
    const first = Object.values(err.errors || {})[0];
    return res.status(400).json({ message: first?.message || "Invalid input" });
  }
  console.error("[ERROR]", err);
  return res.status(500).json({ message: "Internal server error" });
});

export default app;
