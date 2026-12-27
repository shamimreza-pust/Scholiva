import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { createClient } from "redis";

const WINDOW_15_MIN = 15 * 60 * 1000;
const WINDOW_5_MIN = 5 * 60 * 1000;

/**
 * Optional shared store for rate-limit counters. On serverless platforms each
 * instance has its own memory, so set REDIS_URL to enforce limits globally.
 * Falls back to the default in-memory store when REDIS_URL is absent/unreachable.
 */
const createStore = async (prefix) => {
  if (!process.env.REDIS_URL) return undefined;
  try {
    const client = createClient({
      url: process.env.REDIS_URL,
      socket: { connectTimeout: 3000, reconnectStrategy: false },
    });
    client.on("error", (err) => console.error("[redis]", err.message));
    await client.connect();
    return new RedisStore({
      prefix,
      sendCommand: (...args) => client.sendCommand(args),
    });
  } catch (err) {
    console.error(
      "[redis] unavailable, using in-memory rate-limit store:",
      err.message,
    );
    return undefined;
  }
};

const [apiStore, authStore, writeStore] = await Promise.all([
  createStore("rl:api:"),
  createStore("rl:auth:"),
  createStore("rl:write:"),
]);

/** Broad per-IP ceiling (generous enough for shared school/NAT networks). */
export const apiLimiter = rateLimit({
  windowMs: WINDOW_15_MIN,
  max: Number(process.env.API_RATE_LIMIT_MAX) || 600,
  standardHeaders: true,
  legacyHeaders: false,
  store: apiStore,
  message: { message: "Too many requests from this IP, please try again later." },
});

/** Credential endpoints: only failed attempts count toward the limit. */
export const authLimiter = rateLimit({
  windowMs: WINDOW_15_MIN,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 20,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  store: authStore,
  message: { message: "Too many login attempts, please try again after 15 minutes." },
});

/**
 * Per-account write limit applied after `auth`, so one user cannot flood
 * posts, comments, messages, reports, follows or connection requests.
 */
export const writeLimiter = rateLimit({
  windowMs: WINDOW_5_MIN,
  max: Number(process.env.WRITE_RATE_LIMIT_MAX) || 60,
  standardHeaders: true,
  legacyHeaders: false,
  store: writeStore,
  keyGenerator: (req) =>
    req.user?.id ? `user:${req.user.id}` : `ip:${ipKeyGenerator(req.ip)}`,
  message: { message: "You are doing that too often. Please slow down and try again shortly." },
});
