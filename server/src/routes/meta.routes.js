import { Router } from "express";
import { validate } from "../middleware/validate.js";
import {
  paginationQuerySchema,
  permissionsQuerySchema,
} from "../validators/common.validator.js";
import {
  fetchCapabilities,
  fetchPermissions,
  fetchRoles,
} from "../controllers/meta.controller.js";

const router = Router();

router.get("/capabilities", fetchCapabilities);
router.get("/roles", validate({ query: paginationQuerySchema }), fetchRoles);
router.get(
  "/permissions",
  validate({ query: permissionsQuerySchema }),
  fetchPermissions
);

export default router;
