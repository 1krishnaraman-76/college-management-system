import { Router } from "express";
import {
  activateAcademicYear,
  addAcademicYear,
  addCourse,
  addCourseSemester,
  addDepartment,
  editCourse,
  editDepartment,
  fetchAcademicYears,
  fetchCourses,
  fetchCourseSemesters,
  fetchDepartments,
  fetchHodCandidates,
  removeAcademicYear,
  removeCourse,
  removeDepartment,
  removeSemester,
} from "../controllers/academics.controller.js";
import { authenticate, authorizePermissions, authorizeRoles } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  courseIdParamSchema,
  coursesQuerySchema,
  createAcademicYearSchema,
  createCourseSchema,
  createDepartmentSchema,
  createSemesterSchema,
  updateCourseSchema,
  updateDepartmentSchema,
} from "../validators/academics.validator.js";
import { idParamSchema, paginationQuerySchema } from "../validators/common.validator.js";

const router = Router();

// All academic structure endpoints require authentication
router.use(authenticate);

const canManageStructure = [
  authorizeRoles("super_admin", "college_admin"),
  authorizePermissions("departments.manage"),
];

// Academic Years
router.get("/years", fetchAcademicYears);
router.post(
  "/years",
  ...canManageStructure,
  validate({ body: createAcademicYearSchema }),
  addAcademicYear
);
router.patch(
  "/years/:id/set-current",
  ...canManageStructure,
  validate({ params: idParamSchema }),
  activateAcademicYear
);
router.delete(
  "/years/:id",
  ...canManageStructure,
  validate({ params: idParamSchema }),
  removeAcademicYear
);

// Departments
router.get("/departments", validate({ query: paginationQuerySchema }), fetchDepartments);
router.get("/departments/hod-candidates", ...canManageStructure, fetchHodCandidates);
router.post(
  "/departments",
  ...canManageStructure,
  validate({ body: createDepartmentSchema }),
  addDepartment
);
router.put(
  "/departments/:id",
  ...canManageStructure,
  validate({ params: idParamSchema, body: updateDepartmentSchema }),
  editDepartment
);
router.delete(
  "/departments/:id",
  ...canManageStructure,
  validate({ params: idParamSchema }),
  removeDepartment
);

// Courses & Semesters
router.get("/courses", validate({ query: coursesQuerySchema }), fetchCourses);
router.post(
  "/courses",
  ...canManageStructure,
  validate({ body: createCourseSchema }),
  addCourse
);
router.put(
  "/courses/:id",
  ...canManageStructure,
  validate({ params: idParamSchema, body: updateCourseSchema }),
  editCourse
);
router.delete(
  "/courses/:id",
  ...canManageStructure,
  validate({ params: idParamSchema }),
  removeCourse
);

router.get(
  "/courses/:courseId/semesters",
  validate({ params: courseIdParamSchema }),
  fetchCourseSemesters
);
router.post(
  "/courses/:courseId/semesters",
  ...canManageStructure,
  validate({ params: courseIdParamSchema, body: createSemesterSchema }),
  addCourseSemester
);
router.delete(
  "/semesters/:id",
  ...canManageStructure,
  validate({ params: idParamSchema }),
  removeSemester
);

export default router;
