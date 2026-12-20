import { Router } from "express";
import {
  downloadReport,
  fetchReportTypes,
  previewReport,
} from "../controllers/reports.controller.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";
import { writeRateLimiter } from "../middleware/rateLimiters.js";

const router = Router();
router.use(authenticate);

const reportRoles = [
  "super_admin",
  "college_admin",
  "principal",
  "hod",
  "accountant",
  "librarian",
  "placement_officer",
];

router.get("/types", authorizeRoles(...reportRoles), fetchReportTypes);
router.get("/:type/preview", authorizeRoles(...reportRoles), previewReport);
router.get(
  "/:type/export",
  authorizeRoles(...reportRoles),
  writeRateLimiter,
  downloadReport
);

export default router;
