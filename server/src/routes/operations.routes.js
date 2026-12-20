import { Router } from "express";
import {
  addTimetableSlot,
  fetchAttendance,
  fetchAttendanceSummary,
  fetchFacultyAttendance,
  fetchFacultyAttendanceSummary,
  fetchTimetable,
  removeTimetableSlot,
  submitAttendance,
  submitFacultyAttendance,
} from "../controllers/operations.controller.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { idParamSchema } from "../validators/common.validator.js";
import {
  createTimetableSchema,
  markAttendanceSchema,
  markFacultyAttendanceSchema,
} from "../validators/operations.validator.js";

const router = Router();
router.use(authenticate);

// Attendance
router.get(
  "/attendance",
  authorizeRoles("super_admin", "college_admin", "principal", "hod", "faculty"),
  fetchAttendance
);
router.get(
  "/attendance/summary",
  authorizeRoles("super_admin", "college_admin", "principal", "hod", "faculty"),
  fetchAttendanceSummary
);
router.post(
  "/attendance/mark",
  authorizeRoles("super_admin", "college_admin", "hod", "faculty"),
  validate({ body: markAttendanceSchema }),
  submitAttendance
);

// Teacher / Faculty Attendance
router.get(
  "/faculty-attendance",
  authorizeRoles("super_admin", "college_admin", "principal", "hod", "faculty"),
  fetchFacultyAttendance
);
router.get(
  "/faculty-attendance/summary",
  authorizeRoles("super_admin", "college_admin", "principal", "hod"),
  fetchFacultyAttendanceSummary
);
router.post(
  "/faculty-attendance/mark",
  authorizeRoles("super_admin", "college_admin", "principal", "hod"),
  validate({ body: markFacultyAttendanceSchema }),
  submitFacultyAttendance
);

// Timetable (all authenticated users can view; Admin/HOD can edit)
router.get("/timetable", fetchTimetable);
router.post(
  "/timetable",
  authorizeRoles("super_admin", "college_admin", "hod"),
  validate({ body: createTimetableSchema }),
  addTimetableSlot
);
router.delete(
  "/timetable/:id",
  authorizeRoles("super_admin", "college_admin", "hod"),
  validate({ params: idParamSchema }),
  removeTimetableSlot
);

export default router;
