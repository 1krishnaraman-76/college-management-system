import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

/**
 * Signs a compact JWT containing the authenticated user's ID and primary role slugs.
 */
export function signAuthToken({ userId, roles = [] }) {
  return jwt.sign(
    {
      sub: String(userId),
      roles,
    },
    env.JWT.SECRET,
    {
      expiresIn: env.JWT.EXPIRES_IN,
    }
  );
}

/**
 * Verifies a JWT token and returns its decoded payload.
 */
export function verifyAuthToken(token) {
  return jwt.verify(token, env.JWT.SECRET);
}

/**
 * Returns secure HTTP-only cookie options for storing the auth JWT.
 * Note: `sameSite: "none"` requires `secure: true` (HTTPS in production).
 */
export function getAuthCookieOptions() {
  const isProd = env.NODE_ENV === "production";
  const sameSite = isProd ? env.JWT.COOKIE_SAME_SITE : "lax";
  return {
    httpOnly: true,
    secure: isProd || sameSite === "none",
    sameSite,
    path: "/",
    maxAge: 24 * 60 * 60 * 1000, // 1 day
  };
}

/**
 * Returns cookie options for clearing the auth cookie on logout.
 */
export function getClearCookieOptions() {
  const isProd = env.NODE_ENV === "production";
  const sameSite = isProd ? env.JWT.COOKIE_SAME_SITE : "lax";
  return {
    httpOnly: true,
    secure: isProd || sameSite === "none",
    sameSite,
    path: "/",
  };
}
