import {
  createTimetableSlot,
  deleteTimetableSlot,
  getAttendancePercentageReport,
  getFacultyAttendanceSummary,
  listAttendance,
  listFacultyAttendance,
  listTimetable,
  markBulkAttendance,
  markBulkFacultyAttendance,
} from "../services/attendance.service.js";
import { query } from "../config/db.js";
import { extractRequestContext } from "../services/audit.service.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const fetchAttendance = asyncHandler(async (req, res) => {
  const items = await listAttendance(req.query);
  res.status(200).json(new ApiResponse(200, "Attendance records fetched", { items }));
});

export const fetchAttendanceSummary = asyncHandler(async (req, res) => {
  const items = await getAttendancePercentageReport(req.query);
  res.status(200).json(new ApiResponse(200, "Attendance summary fetched", { items }));
});

export const submitAttendance = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const items = await markBulkAttendance({
    ...body,
    actorUser: req.user,
    ...ctx,
  });
  res.status(200).json(new ApiResponse(200, "Attendance saved successfully", { items }));
});

export const fetchTimetable = asyncHandler(async (req, res) => {
  const items = await listTimetable(req.query);
  res.status(200).json(new ApiResponse(200, "Timetable fetched", { items }));
});

export const addTimetableSlot = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const items = await createTimetableSlot(body, req.user.id, ctx);
  res.status(201).json(new ApiResponse(201, "Timetable slot created", { items }));
});

export const removeTimetableSlot = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const ctx = extractRequestContext(req);
  await deleteTimetableSlot(id, req.user.id, ctx);
  res.status(200).json(new ApiResponse(200, "Timetable slot deleted"));
});

// Teacher / Faculty Attendance
export const fetchFacultyAttendance = asyncHandler(async (req, res) => {
  const isSupervisor = req.user.roles?.some((r) =>
    ["super_admin", "college_admin", "principal", "hod"].includes(r)
  );
  let filter = { ...req.query };
  if (!isSupervisor) {
    const [fac] = await query(`SELECT id FROM faculty WHERE user_id = ? LIMIT 1`, [
      req.user.id,
    ]);
    filter = { ...filter, facultyId: fac?.id || -1 };
  }
  const items = await listFacultyAttendance(filter);
  res
    .status(200)
    .json(new ApiResponse(200, "Teacher attendance fetched", { items }));
});

export const fetchFacultyAttendanceSummary = asyncHandler(async (req, res) => {
  const items = await getFacultyAttendanceSummary(req.query);
  res
    .status(200)
    .json(new ApiResponse(200, "Teacher attendance summary fetched", { items }));
});

export const submitFacultyAttendance = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const items = await markBulkFacultyAttendance({
    ...body,
    actorUser: req.user,
    ...ctx,
  });
  res
    .status(200)
    .json(new ApiResponse(200, "Teacher attendance saved successfully", { items }));
});
