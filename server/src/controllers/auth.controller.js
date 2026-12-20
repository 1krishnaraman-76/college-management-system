import { env } from "../config/env.js";
import {
  changePassword,
  createUserAccount,
  getRoleDashboardSummary,
  loginWithPassword,
} from "../services/auth.service.js";
import { extractRequestContext, recordAuditLog } from "../services/audit.service.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { getAuthCookieOptions, getClearCookieOptions } from "../utils/jwt.js";

/**
 * POST /api/v1/auth/login
 * Authenticates user credentials and stores JWT in an HTTP-only cookie.
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.validated?.body || req.body;
  const { ipAddress, userAgent } = extractRequestContext(req);

  const { user, token } = await loginWithPassword({
    email,
    password,
    ipAddress,
    userAgent,
  });

  res.cookie(env.JWT.COOKIE_NAME, token, getAuthCookieOptions());
  res.status(200).json(new ApiResponse(200, "Signed in successfully", { user }));
});

/**
 * POST /api/v1/auth/logout
 * Clears the HTTP-only auth cookie and records logout if session was active.
 */
export const logout = asyncHandler(async (req, res) => {
  const { ipAddress, userAgent } = extractRequestContext(req);
  if (req.user?.id) {
    await recordAuditLog({
      userId: req.user.id,
      action: "USER_LOGOUT",
      entityType: "user",
      entityId: req.user.id,
      ipAddress,
      userAgent,
    });
  }

  res.clearCookie(env.JWT.COOKIE_NAME, getClearCookieOptions());
  res.status(200).json(new ApiResponse(200, "Signed out successfully"));
});

/**
 * GET /api/v1/auth/me
 * Returns the authenticated user's profile, roles, and permissions.
 */
export const getMe = asyncHandler(async (req, res) => {
  res
    .status(200)
    .json(new ApiResponse(200, "Authenticated session active", { user: req.user }));
});

/**
 * POST /api/v1/auth/change-password
 * Updates the signed-in user's password.
 */
export const updatePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.validated?.body || req.body;
  const { ipAddress, userAgent } = extractRequestContext(req);

  await changePassword({
    userId: req.user.id,
    currentPassword,
    newPassword,
    ipAddress,
    userAgent,
  });

  res
    .status(200)
    .json(new ApiResponse(200, "Password updated successfully"));
});

/**
 * POST /api/v1/auth/users
 * Admin-only endpoint to create a new ERP user account with an assigned role.
 */
export const createUser = asyncHandler(async (req, res) => {
  const payload = req.validated?.body || req.body;
  const { ipAddress, userAgent } = extractRequestContext(req);

  const createdUser = await createUserAccount({
    ...payload,
    actorUserId: req.user.id,
    ipAddress,
    userAgent,
  });

  res
    .status(201)
    .json(new ApiResponse(201, "User account created successfully", { user: createdUser }));
});

/**
 * GET /api/v1/auth/dashboard-summary
 * Returns live role summary and personal audit activity for the signed-in user.
 */
export const fetchDashboardSummary = asyncHandler(async (req, res) => {
  const summary = await getRoleDashboardSummary(req.user);
  res
    .status(200)
    .json(new ApiResponse(200, "Role dashboard summary loaded", summary));
});
