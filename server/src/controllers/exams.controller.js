import {
  createExamination,
  deleteExamination,
  getExamMarksSheet,
  listExaminations,
  saveExamMarks,
} from "../services/exams.service.js";
import { extractRequestContext } from "../services/audit.service.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const fetchExaminations = asyncHandler(async (req, res) => {
  const items = await listExaminations(req.query);
  res.status(200).json(new ApiResponse(200, "Examinations fetched", { items }));
});

export const addExamination = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const examination = await createExamination(body, req.user.id, ctx);
  res.status(201).json(new ApiResponse(201, "Examination scheduled", { examination }));
});

export const removeExamination = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const ctx = extractRequestContext(req);
  await deleteExamination(id, req.user.id, ctx);
  res.status(200).json(new ApiResponse(200, "Examination deleted"));
});

export const fetchExamMarks = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const data = await getExamMarksSheet(id);
  res.status(200).json(new ApiResponse(200, "Exam marks sheet fetched", data));
});

export const submitExamMarks = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const { entries } = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const data = await saveExamMarks({
    examId: id,
    entries,
    actorUserId: req.user.id,
    ctx,
  });
  res.status(200).json(new ApiResponse(200, "Marks saved successfully", data));
});
