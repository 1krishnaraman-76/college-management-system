import { Router } from "express";
import {
  addStudent,
  addStudentEnrollment,
  editStudent,
  fetchParents,
  fetchStudentDetails,
  fetchStudentPortal,
  fetchStudents,
} from "../controllers/students.controller.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { idParamSchema } from "../validators/common.validator.js";
import {
  createStudentSchema,
  enrollStudentSchema,
  studentsQuerySchema,
  updateStudentSchema,
} from "../validators/people.validator.js";

const router = Router();
router.use(authenticate);

// Student self-service dashboard endpoint
router.get("/me/overview", authorizeRoles("student"), fetchStudentPortal);

// Staff & Admin student management
const staffReaderRoles = [
  "super_admin",
  "college_admin",
  "principal",
  "hod",
  "faculty",
  "accountant",
  "librarian",
  "placement_officer",
];
const adminWriterRoles = ["super_admin", "college_admin"];

router.get("/parents", authorizeRoles(...adminWriterRoles), fetchParents);
router.get(
  "/",
  authorizeRoles(...staffReaderRoles),
  validate({ query: studentsQuerySchema }),
  fetchStudents
);
router.get(
  "/:id",
  authorizeRoles(...staffReaderRoles),
  validate({ params: idParamSchema }),
  fetchStudentDetails
);
router.post(
  "/",
  authorizeRoles(...adminWriterRoles),
  validate({ body: createStudentSchema }),
  addStudent
);
router.put(
  "/:id",
  authorizeRoles(...adminWriterRoles),
  validate({ params: idParamSchema, body: updateStudentSchema }),
  editStudent
);
router.post(
  "/:id/enroll",
  authorizeRoles(...adminWriterRoles, "hod"),
  validate({ params: idParamSchema, body: enrollStudentSchema }),
  addStudentEnrollment
);

export default router;
