import { Router } from "express";
import {
  addSubject,
  editSubject,
  fetchSubjects,
  removeSubject,
} from "../controllers/subjects.controller.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { idParamSchema } from "../validators/common.validator.js";
import {
  createSubjectSchema,
  subjectsQuerySchema,
  updateSubjectSchema,
} from "../validators/people.validator.js";

const router = Router();
router.use(authenticate);

router.get("/", validate({ query: subjectsQuerySchema }), fetchSubjects);
router.post(
  "/",
  authorizeRoles("super_admin", "college_admin", "hod"),
  validate({ body: createSubjectSchema }),
  addSubject
);
router.put(
  "/:id",
  authorizeRoles("super_admin", "college_admin", "hod"),
  validate({ params: idParamSchema, body: updateSubjectSchema }),
  editSubject
);
router.delete(
  "/:id",
  authorizeRoles("super_admin", "college_admin"),
  validate({ params: idParamSchema }),
  removeSubject
);

export default router;
