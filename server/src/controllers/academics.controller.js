import {
  createAcademicYear,
  createCourse,
  createCourseSemester,
  createDepartment,
  deleteAcademicYear,
  deleteCourse,
  deleteDepartment,
  deleteSemester,
  listAcademicYears,
  listCourseSemesters,
  listCourses,
  listDepartments,
  listHodCandidates,
  updateCourse,
  updateDepartment,
} from "../services/academics.service.js";
import { extractRequestContext } from "../services/audit.service.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// Academic Years
export const fetchAcademicYears = asyncHandler(async (_req, res) => {
  const years = await listAcademicYears();
  res.status(200).json(new ApiResponse(200, "Academic years fetched", { items: years }));
});

export const addAcademicYear = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const year = await createAcademicYear({ ...body, actorUserId: req.user.id, ...ctx });
  res.status(201).json(new ApiResponse(201, "Academic year created", { academicYear: year }));
});

export const activateAcademicYear = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const ctx = extractRequestContext(req);
  const years = await setCurrentAcademicYearHelper(id, req.user.id, ctx);
  res.status(200).json(new ApiResponse(200, "Current academic year updated", { items: years }));
});

import { setCurrentAcademicYear } from "../services/academics.service.js";
async function setCurrentAcademicYearHelper(id, actorUserId, ctx) {
  return setCurrentAcademicYear({ id, actorUserId, ...ctx });
}

export const removeAcademicYear = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const ctx = extractRequestContext(req);
  await deleteAcademicYear({ id, actorUserId: req.user.id, ...ctx });
  res.status(200).json(new ApiResponse(200, "Academic year deleted"));
});

// Departments
export const fetchDepartments = asyncHandler(async (req, res) => {
  const queryParams = req.validated?.query || req.query;
  const data = await listDepartments(queryParams);
  res.status(200).json(new ApiResponse(200, "Departments fetched", data));
});

export const fetchHodCandidates = asyncHandler(async (_req, res) => {
  const items = await listHodCandidates();
  res.status(200).json(new ApiResponse(200, "HOD candidates fetched", { items }));
});

export const addDepartment = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const department = await createDepartment({ ...body, actorUserId: req.user.id, ...ctx });
  res.status(201).json(new ApiResponse(201, "Department created", { department }));
});

export const editDepartment = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const department = await updateDepartment({
    id,
    data: body,
    actorUserId: req.user.id,
    ...ctx,
  });
  res.status(200).json(new ApiResponse(200, "Department updated", { department }));
});

export const removeDepartment = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const ctx = extractRequestContext(req);
  await deleteDepartment({ id, actorUserId: req.user.id, ...ctx });
  res.status(200).json(new ApiResponse(200, "Department deleted"));
});

// Courses & Semesters
export const fetchCourses = asyncHandler(async (req, res) => {
  const queryParams = req.validated?.query || req.query;
  const data = await listCourses(queryParams);
  res.status(200).json(new ApiResponse(200, "Courses fetched", data));
});

export const addCourse = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const course = await createCourse({ ...body, actorUserId: req.user.id, ...ctx });
  res.status(201).json(new ApiResponse(201, "Course created", { course }));
});

export const editCourse = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const course = await updateCourse({
    id,
    data: body,
    actorUserId: req.user.id,
    ...ctx,
  });
  res.status(200).json(new ApiResponse(200, "Course updated", { course }));
});

export const removeCourse = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const ctx = extractRequestContext(req);
  await deleteCourse({ id, actorUserId: req.user.id, ...ctx });
  res.status(200).json(new ApiResponse(200, "Course deleted"));
});

export const fetchCourseSemesters = asyncHandler(async (req, res) => {
  const { courseId } = req.validated?.params || req.params;
  const data = await listCourseSemesters(courseId);
  res.status(200).json(new ApiResponse(200, "Semesters fetched", data));
});

export const addCourseSemester = asyncHandler(async (req, res) => {
  const { courseId } = req.validated?.params || req.params;
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const semester = await createCourseSemester({
    courseId,
    ...body,
    actorUserId: req.user.id,
    ...ctx,
  });
  res.status(201).json(new ApiResponse(201, "Semester added", { semester }));
});

export const removeSemester = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const ctx = extractRequestContext(req);
  await deleteSemester({ id, actorUserId: req.user.id, ...ctx });
  res.status(200).json(new ApiResponse(200, "Semester deleted"));
});
