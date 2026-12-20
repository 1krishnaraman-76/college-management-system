import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";

const isProd = env.NODE_ENV === "production";

function buildRateLimitMessage(message) {
  return {
    success: false,
    statusCode: 429,
    message,
  };
}

/**
 * General API rate limiter applied to all /api/v1 routes.
 * Higher ceiling in development to avoid triggering during React StrictMode double-fetches.
 */
export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isProd ? 300 : 3000,
  standardHeaders: true,
  legacyHeaders: false,
  message: buildRateLimitMessage(
    "Too many requests from this IP, please try again after 15 minutes."
  ),
});

/**
 * Stricter limiter for authentication endpoints (login, password reset)
 * to protect against brute-force attacks.
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 20 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: buildRateLimitMessage(
    "Too many failed authentication attempts. Please wait 15 minutes and try again."
  ),
});

/**
 * Limiter for file uploads and heavy report/export operations.
 */
export const writeRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: buildRateLimitMessage(
    "Too many upload or export requests. Please slow down and try again."
  ),
});
