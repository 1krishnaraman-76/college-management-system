import { env } from "../config/env.js";
import { getUserSessionById } from "../services/auth.service.js";
import { AppError } from "../utils/AppError.js";
import { verifyAuthToken } from "../utils/jwt.js";

/**
 * Verifies the HTTP-only JWT cookie and attaches the fresh user session
 * (with active status, roles, and permissions from MySQL) to `req.user`.
 */
export async function authenticate(req, _res, next) {
  try {
    const token = req.cookies?.[env.JWT.COOKIE_NAME];
    if (!token) {
      return next(new AppError(401, "Authentication required. Please sign in."));
    }

    let decoded;
    try {
      decoded = verifyAuthToken(token);
    } catch (error) {
      const msg =
        error.name === "TokenExpiredError"
          ? "Your session has expired. Please sign in again."
          : "Invalid authentication token.";
      return next(new AppError(401, msg));
    }

    const userId = Number(decoded.sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      return next(new AppError(401, "Invalid session subject."));
    }

    const user = await getUserSessionById(userId);
    if (!user || !user.isActive) {
      return next(new AppError(401, "Account is inactive or no longer exists."));
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Restricts route access to users possessing at least one of the allowed role slugs.
 * Super Admin can optionally be included explicitly in allowedRoles for clarity.
 *
 * @param  {...string} allowedRoles - Role slugs e.g. 'super_admin', 'college_admin', 'faculty'
 */
export function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, "Authentication required."));
    }

    const userRoleSlugs = req.user.roles || [];
    const hasMatch = allowedRoles.some((role) => userRoleSlugs.includes(role));

    if (!hasMatch) {
      return next(
        new AppError(
          403,
          `Access denied. Required role: ${allowedRoles.join(" or ")}.`
        )
      );
    }

    return next();
  };
}

/**
 * Restricts route access to users whose assigned roles grant ALL required permissions.
 *
 * @param  {...string} requiredPermissions - Permission codes e.g. 'students.manage'
 */
export function authorizePermissions(...requiredPermissions) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, "Authentication required."));
    }

    const userPerms = new Set(req.user.permissions || []);
    const missing = requiredPermissions.filter((perm) => !userPerms.has(perm));

    if (missing.length > 0) {
      return next(
        new AppError(
          403,
          `Insufficient permissions. Missing: ${missing.join(", ")}.`
        )
      );
    }

    return next();
  };
}
