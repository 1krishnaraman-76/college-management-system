import { Router } from "express";
import {
  createUser,
  fetchDashboardSummary,
  getMe,
  login,
  logout,
  updatePassword,
} from "../controllers/auth.controller.js";
import { authenticate, authorizePermissions, authorizeRoles } from "../middleware/auth.js";
import { authRateLimiter } from "../middleware/rateLimiters.js";
import { validate } from "../middleware/validate.js";
import {
  changePasswordSchema,
  createUserSchema,
  loginSchema,
} from "../validators/auth.validator.js";

const router = Router();

router.post("/login", authRateLimiter, validate({ body: loginSchema }), login);
router.post("/logout", logout);

// Protected session routes
router.get("/me", authenticate, getMe);
router.get("/dashboard-summary", authenticate, fetchDashboardSummary);
router.post(
  "/change-password",
  authenticate,
  validate({ body: changePasswordSchema }),
  updatePassword
);

// Protected RBAC Admin route
router.post(
  "/users",
  authenticate,
  authorizeRoles("super_admin", "college_admin"),
  authorizePermissions("users.manage"),
  validate({ body: createUserSchema }),
  createUser
);

export default router;
