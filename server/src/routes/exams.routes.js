import { Router } from "express";
import {
  addExamination,
  fetchExamMarks,
  fetchExaminations,
  removeExamination,
  submitExamMarks,
} from "../controllers/exams.controller.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { idParamSchema } from "../validators/common.validator.js";
import { createExamSchema, enterMarksSchema } from "../validators/operations.validator.js";

const router = Router();
router.use(authenticate);

router.get("/", fetchExaminations);
router.post(
  "/",
  authorizeRoles("super_admin", "college_admin", "hod"),
  validate({ body: createExamSchema }),
  addExamination
);
router.delete(
  "/:id",
  authorizeRoles("super_admin", "college_admin"),
  validate({ params: idParamSchema }),
  removeExamination
);

router.get(
  "/:id/marks",
  authorizeRoles("super_admin", "college_admin", "principal", "hod", "faculty"),
  validate({ params: idParamSchema }),
  fetchExamMarks
);
router.post(
  "/:id/marks",
  authorizeRoles("super_admin", "college_admin", "hod", "faculty"),
  validate({ params: idParamSchema, body: enterMarksSchema }),
  submitExamMarks
);

export default router;
