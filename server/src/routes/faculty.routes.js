import { Router } from "express";
import {
  addFaculty,
  addFacultyAssignment,
  deleteFacultyAssignment,
  editFaculty,
  fetchFaculty,
  fetchFacultyAssignments,
  fetchFacultyDetails,
  fetchFacultyPortal,
} from "../controllers/faculty.controller.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { idParamSchema } from "../validators/common.validator.js";
import {
  assignFacultySubjectSchema,
  createFacultySchema,
  facultyQuerySchema,
  updateFacultySchema,
} from "../validators/people.validator.js";

const router = Router();
router.use(authenticate);

// Faculty / HOD self-service portal
router.get("/me/overview", authorizeRoles("faculty", "hod"), fetchFacultyPortal);

// Subject assignments
router.get(
  "/assignments/list",
  authorizeRoles("super_admin", "college_admin", "principal", "hod", "faculty"),
  fetchFacultyAssignments
);
router.post(
  "/assignments",
  authorizeRoles("super_admin", "college_admin", "hod"),
  validate({ body: assignFacultySubjectSchema }),
  addFacultyAssignment
);
router.delete(
  "/assignments/:id",
  authorizeRoles("super_admin", "college_admin", "hod"),
  validate({ params: idParamSchema }),
  deleteFacultyAssignment
);

// Faculty directory CRUD
router.get(
  "/",
  authorizeRoles("super_admin", "college_admin", "principal", "hod", "faculty"),
  validate({ query: facultyQuerySchema }),
  fetchFaculty
);
router.get(
  "/:id",
  authorizeRoles("super_admin", "college_admin", "principal", "hod"),
  validate({ params: idParamSchema }),
  fetchFacultyDetails
);
router.post(
  "/",
  authorizeRoles("super_admin", "college_admin"),
  validate({ body: createFacultySchema }),
  addFaculty
);
router.put(
  "/:id",
  authorizeRoles("super_admin", "college_admin"),
  validate({ params: idParamSchema, body: updateFacultySchema }),
  editFaculty
);

export default router;
