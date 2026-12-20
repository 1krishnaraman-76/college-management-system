import { Router } from "express";
import {
  changeUserRole,
  changeUserStatus,
  fetchAdminOverview,
  fetchSettings,
  fetchUsers,
  saveSettings,
} from "../controllers/admin.controller.js";
import { authenticate, authorizePermissions, authorizeRoles } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  updateSettingsSchema,
  updateUserRoleSchema,
  updateUserStatusSchema,
  usersQuerySchema,
} from "../validators/admin.validator.js";
import { idParamSchema } from "../validators/common.validator.js";

const router = Router();

router.use(authenticate);

// Admin & Principal executive overview
router.get(
  "/overview",
  authorizeRoles("super_admin", "college_admin", "principal"),
  fetchAdminOverview
);

// User management (Super Admin & College Admin)
router.get(
  "/users",
  authorizeRoles("super_admin", "college_admin"),
  authorizePermissions("users.manage"),
  validate({ query: usersQuerySchema }),
  fetchUsers
);

router.patch(
  "/users/:id/status",
  authorizeRoles("super_admin", "college_admin"),
  authorizePermissions("users.manage"),
  validate({ params: idParamSchema, body: updateUserStatusSchema }),
  changeUserStatus
);

router.patch(
  "/users/:id/role",
  authorizeRoles("super_admin", "college_admin"),
  authorizePermissions("users.manage"),
  validate({ params: idParamSchema, body: updateUserRoleSchema }),
  changeUserRole
);

// System Settings
router.get(
  "/settings",
  authorizeRoles("super_admin", "college_admin", "principal"),
  fetchSettings
);

router.put(
  "/settings",
  authorizeRoles("super_admin", "college_admin"),
  authorizePermissions("settings.manage"),
  validate({ body: updateSettingsSchema }),
  saveSettings
);

export default router;
