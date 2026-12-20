import {
  createSubject,
  deleteSubject,
  listSubjects,
  updateSubject,
} from "../services/subjects.service.js";
import { extractRequestContext } from "../services/audit.service.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const fetchSubjects = asyncHandler(async (req, res) => {
  const queryParams = req.validated?.query || req.query;
  const data = await listSubjects(queryParams);
  res.status(200).json(new ApiResponse(200, "Subjects fetched", data));
});

export const addSubject = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const subject = await createSubject({ ...body, actorUserId: req.user.id, ...ctx });
  res.status(201).json(new ApiResponse(201, "Subject created", { subject }));
});

export const editSubject = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const subject = await updateSubject({
    id,
    data: body,
    actorUserId: req.user.id,
    ...ctx,
  });
  res.status(200).json(new ApiResponse(200, "Subject updated", { subject }));
});

export const removeSubject = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const ctx = extractRequestContext(req);
  await deleteSubject({ id, actorUserId: req.user.id, ...ctx });
  res.status(200).json(new ApiResponse(200, "Subject deleted"));
});
