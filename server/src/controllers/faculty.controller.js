import {
  assignFacultySubject,
  createFaculty,
  getFacultyById,
  getFacultyPortalOverview,
  listFaculty,
  listFacultySubjectAssignments,
  removeFacultySubjectAssignment,
  updateFaculty,
} from "../services/faculty.service.js";
import { extractRequestContext } from "../services/audit.service.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const fetchFacultyPortal = asyncHandler(async (req, res) => {
  const data = await getFacultyPortalOverview(req.user.id);
  res.status(200).json(new ApiResponse(200, "Faculty portal loaded", data));
});

export const fetchFaculty = asyncHandler(async (req, res) => {
  const queryParams = req.validated?.query || req.query;
  const data = await listFaculty(queryParams);
  res.status(200).json(new ApiResponse(200, "Faculty fetched", data));
});

export const fetchFacultyDetails = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const faculty = await getFacultyById(id);
  res.status(200).json(new ApiResponse(200, "Faculty profile fetched", { faculty }));
});

export const addFaculty = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const faculty = await createFaculty({ ...body, actorUserId: req.user.id, ...ctx });
  res.status(201).json(new ApiResponse(201, "Faculty added", { faculty }));
});

export const editFaculty = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const faculty = await updateFaculty({
    id,
    data: body,
    actorUserId: req.user.id,
    ...ctx,
  });
  res.status(200).json(new ApiResponse(200, "Faculty updated", { faculty }));
});

export const fetchFacultyAssignments = asyncHandler(async (req, res) => {
  const facultyId = req.query.facultyId || null;
  const items = await listFacultySubjectAssignments(facultyId);
  res
    .status(200)
    .json(new ApiResponse(200, "Faculty subject assignments fetched", { items }));
});

export const addFacultyAssignment = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const items = await assignFacultySubject({
    ...body,
    actorUserId: req.user.id,
    ...ctx,
  });
  res.status(201).json(new ApiResponse(201, "Subject assigned to faculty", { items }));
});

export const deleteFacultyAssignment = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const ctx = extractRequestContext(req);
  await removeFacultySubjectAssignment({ id, actorUserId: req.user.id, ...ctx });
  res.status(200).json(new ApiResponse(200, "Subject assignment removed"));
});
