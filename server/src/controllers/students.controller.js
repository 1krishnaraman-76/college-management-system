import {
  createStudent,
  enrollStudent,
  getStudentById,
  getStudentPortalOverview,
  listParentOptions,
  listStudents,
  updateStudent,
} from "../services/students.service.js";
import { extractRequestContext } from "../services/audit.service.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const fetchStudentPortal = asyncHandler(async (req, res) => {
  const data = await getStudentPortalOverview(req.user.id);
  res.status(200).json(new ApiResponse(200, "Student portal loaded", data));
});

export const fetchParents = asyncHandler(async (_req, res) => {
  const items = await listParentOptions();
  res.status(200).json(new ApiResponse(200, "Parent accounts fetched", { items }));
});

export const fetchStudents = asyncHandler(async (req, res) => {
  const queryParams = req.validated?.query || req.query;
  const data = await listStudents(queryParams);
  res.status(200).json(new ApiResponse(200, "Students fetched", data));
});

export const fetchStudentDetails = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const student = await getStudentById(id);
  res.status(200).json(new ApiResponse(200, "Student profile fetched", { student }));
});

export const addStudent = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const student = await createStudent({ ...body, actorUserId: req.user.id, ...ctx });
  res.status(201).json(new ApiResponse(201, "Student admitted successfully", { student }));
});

export const editStudent = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const student = await updateStudent({
    id,
    data: body,
    actorUserId: req.user.id,
    ...ctx,
  });
  res.status(200).json(new ApiResponse(200, "Student updated", { student }));
});

export const addStudentEnrollment = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const student = await enrollStudent({
    studentId: id,
    ...body,
    actorUserId: req.user.id,
    ...ctx,
  });
  res.status(200).json(new ApiResponse(200, "Student enrolled in semester", { student }));
});
