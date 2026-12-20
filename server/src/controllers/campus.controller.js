import { listAuditLogs } from "../services/audit.service.js";
import { extractRequestContext } from "../services/audit.service.js";
import {
  allocateHostelRoom,
  allocateTransport,
  applyForPlacementDrive,
  applyLeave,
  createAssignment,
  createComplaint,
  createEvent,
  createHostelRoom,
  createNotice,
  createPlacementDrive,
  createStudyMaterial,
  createTransportRoute,
  deleteEvent,
  deleteNotice,
  deleteStudyMaterial,
  getParentPortalOverview,
  gradeSubmission,
  listAssignments,
  listAssignmentSubmissions,
  listComplaints,
  listEvents,
  listHostelData,
  listLeaveRequests,
  listNotices,
  listPlacementData,
  listStudyMaterials,
  listTransportData,
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  resolveComplaint,
  reviewLeave,
  submitAssignment,
  updatePlacementApplication,
} from "../services/campus.service.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";

// Assignments & Study Materials
export const fetchAssignments = asyncHandler(async (req, res) => {
  const items = await listAssignments(req.query.subjectId || null);
  res.status(200).json(new ApiResponse(200, "Assignments fetched", { items }));
});

export const addAssignment = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const item = await createAssignment(body, req.user.id, extractRequestContext(req));
  res.status(201).json(new ApiResponse(201, "Assignment published", { assignment: item }));
});

export const fetchSubmissions = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const items = await listAssignmentSubmissions(id);
  res.status(200).json(new ApiResponse(200, "Submissions fetched", { items }));
});

export const postSubmission = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const body = req.validated?.body || req.body;
  const items = await submitAssignment({
    assignmentId: id,
    userId: req.user.id,
    payload: body,
    ctx: extractRequestContext(req),
  });
  res.status(200).json(new ApiResponse(200, "Assignment submitted", { items }));
});

export const postGradeSubmission = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const body = req.validated?.body || req.body;
  await gradeSubmission({
    submissionId: id,
    score: body.score,
    feedback: body.feedback,
    userId: req.user.id,
    ctx: extractRequestContext(req),
  });
  res.status(200).json(new ApiResponse(200, "Submission graded"));
});

export const fetchStudyMaterials = asyncHandler(async (req, res) => {
  const items = await listStudyMaterials(req.query.subjectId || null);
  res.status(200).json(new ApiResponse(200, "Study materials fetched", { items }));
});

export const addStudyMaterial = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const item = await createStudyMaterial(body, req.user.id, extractRequestContext(req));
  res.status(201).json(new ApiResponse(201, "Study material uploaded", { material: item }));
});

export const removeStudyMaterial = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  await deleteStudyMaterial(id);
  res.status(200).json(new ApiResponse(200, "Study material deleted"));
});

// Notices
export const fetchNotices = asyncHandler(async (_req, res) => {
  const items = await listNotices();
  res.status(200).json(new ApiResponse(200, "Notices fetched", { items }));
});

export const addNotice = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const notice = await createNotice(body, req.user.id, extractRequestContext(req));
  res.status(201).json(new ApiResponse(201, "Notice published", { notice }));
});

export const removeNotice = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  await deleteNotice(id);
  res.status(200).json(new ApiResponse(200, "Notice deleted"));
});

// Leave Requests
export const fetchLeaves = asyncHandler(async (req, res) => {
  const isApprover = req.user.roles?.some((r) =>
    ["super_admin", "college_admin", "principal", "hod"].includes(r)
  );
  const items = await listLeaveRequests({ userId: req.user.id, all: isApprover });
  res.status(200).json(new ApiResponse(200, "Leave requests fetched", { items }));
});

export const submitLeave = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const items = await applyLeave(body, req.user.id, extractRequestContext(req));
  res.status(201).json(new ApiResponse(201, "Leave request submitted", { items }));
});

export const handleReviewLeave = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const body = req.validated?.body || req.body;
  const items = await reviewLeave(id, body, req.user.id, extractRequestContext(req));
  res.status(200).json(new ApiResponse(200, "Leave status updated", { items }));
});

// Parent Portal & Notifications
export const fetchParentPortal = asyncHandler(async (req, res) => {
  const data = await getParentPortalOverview(req.user.id);
  res.status(200).json(new ApiResponse(200, "Parent portal loaded", data));
});

export const fetchNotifications = asyncHandler(async (req, res) => {
  const items = await listUserNotifications(req.user.id);
  res.status(200).json(new ApiResponse(200, "Notifications fetched", { items }));
});

export const readNotification = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  await markNotificationRead(id, req.user.id);
  res.status(200).json(new ApiResponse(200, "Notification marked as read"));
});

export const readAllNotifications = asyncHandler(async (req, res) => {
  await markAllNotificationsRead(req.user.id);
  res.status(200).json(new ApiResponse(200, "All notifications marked as read"));
});

// Hostel, Transport, Placements, Events, Complaints, Audit Logs
export const fetchHostels = asyncHandler(async (_req, res) => {
  const data = await listHostelData();
  res.status(200).json(new ApiResponse(200, "Hostel data fetched", data));
});

export const addHostelRoom = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const data = await createHostelRoom(body, req.user.id, extractRequestContext(req));
  res.status(201).json(new ApiResponse(201, "Hostel room added", data));
});

export const assignHostelRoom = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const data = await allocateHostelRoom(body, req.user.id, extractRequestContext(req));
  res.status(201).json(new ApiResponse(201, "Hostel allocated", data));
});

export const fetchTransport = asyncHandler(async (_req, res) => {
  const data = await listTransportData();
  res.status(200).json(new ApiResponse(200, "Transport data fetched", data));
});

export const addTransportRoute = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const data = await createTransportRoute(body, req.user.id, extractRequestContext(req));
  res.status(201).json(new ApiResponse(201, "Transport route added", data));
});

export const assignTransport = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const data = await allocateTransport(body, req.user.id, extractRequestContext(req));
  res.status(201).json(new ApiResponse(201, "Transport pass issued", data));
});

export const fetchPlacements = asyncHandler(async (_req, res) => {
  const data = await listPlacementData();
  res.status(200).json(new ApiResponse(200, "Placements fetched", data));
});

export const addPlacementDrive = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const data = await createPlacementDrive(body, req.user.id, extractRequestContext(req));
  res.status(201).json(new ApiResponse(201, "Placement drive published", data));
});

export const applyPlacement = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const data = await applyForPlacementDrive(id, req.user.id, extractRequestContext(req));
  res.status(201).json(new ApiResponse(201, "Application submitted", data));
});

export const updatePlacementApp = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const body = req.validated?.body || req.body;
  const data = await updatePlacementApplication(id, body, req.user.id, extractRequestContext(req));
  res.status(200).json(new ApiResponse(200, "Application status updated", data));
});

export const fetchEvents = asyncHandler(async (_req, res) => {
  const items = await listEvents();
  res.status(200).json(new ApiResponse(200, "Events fetched", { items }));
});

export const addEvent = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const items = await createEvent(body, req.user.id, extractRequestContext(req));
  res.status(201).json(new ApiResponse(201, "Event created", { items }));
});

export const removeEvent = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  await deleteEvent(id);
  res.status(200).json(new ApiResponse(200, "Event deleted"));
});

export const fetchComplaints = asyncHandler(async (req, res) => {
  const isResolver = req.user.roles?.some((r) =>
    ["super_admin", "college_admin", "principal", "hod"].includes(r)
  );
  const items = await listComplaints({ userId: req.user.id, all: isResolver });
  res.status(200).json(new ApiResponse(200, "Complaints fetched", { items }));
});

export const submitComplaint = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const items = await createComplaint(body, req.user.id, extractRequestContext(req));
  res.status(201).json(new ApiResponse(201, "Feedback/complaint submitted", { items }));
});

export const updateComplaint = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const body = req.validated?.body || req.body;
  const items = await resolveComplaint(id, body, req.user.id, extractRequestContext(req));
  res.status(200).json(new ApiResponse(200, "Complaint updated", { items }));
});

export const fetchAuditLogs = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query, { defaultLimit: 25 });
  const { total, rows } = await listAuditLogs({
    limit,
    offset,
    action: req.query.action || "",
    entityType: req.query.entityType || "",
  });
  res.status(200).json(
    new ApiResponse(200, "Audit logs fetched", {
      items: rows,
      pagination: buildPaginationMeta({ total, page, limit }),
    })
  );
});
