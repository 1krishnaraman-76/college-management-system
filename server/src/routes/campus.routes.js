import { Router } from "express";
import {
  addAssignment,
  addEvent,
  addHostelRoom,
  addNotice,
  addPlacementDrive,
  addStudyMaterial,
  addTransportRoute,
  applyPlacement,
  assignHostelRoom,
  assignTransport,
  fetchAssignments,
  fetchAuditLogs,
  fetchComplaints,
  fetchEvents,
  fetchHostels,
  fetchLeaves,
  fetchNotices,
  fetchNotifications,
  fetchParentPortal,
  fetchPlacements,
  fetchStudyMaterials,
  fetchSubmissions,
  fetchTransport,
  handleReviewLeave,
  postGradeSubmission,
  postSubmission,
  readAllNotifications,
  readNotification,
  removeEvent,
  removeNotice,
  removeStudyMaterial,
  submitComplaint,
  submitLeave,
  updateComplaint,
  updatePlacementApp,
} from "../controllers/campus.controller.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  allocateHostelSchema,
  allocateTransportSchema,
  createAssignmentSchema,
  createComplaintSchema,
  createEventSchema,
  createHostelRoomSchema,
  createLeaveSchema,
  createNoticeSchema,
  createPlacementDriveSchema,
  createStudyMaterialSchema,
  createTransportRouteSchema,
  gradeSubmissionSchema,
  resolveComplaintSchema,
  reviewLeaveSchema,
  submitAssignmentSchema,
  updateApplicationStatusSchema,
} from "../validators/campus.validator.js";
import { idParamSchema } from "../validators/common.validator.js";

const router = Router();
router.use(authenticate);

// Assignments & Study Materials
router.get("/assignments", fetchAssignments);
router.post(
  "/assignments",
  authorizeRoles("super_admin", "college_admin", "hod", "faculty"),
  validate({ body: createAssignmentSchema }),
  addAssignment
);
router.get(
  "/assignments/:id/submissions",
  authorizeRoles("super_admin", "college_admin", "hod", "faculty"),
  validate({ params: idParamSchema }),
  fetchSubmissions
);
router.post(
  "/assignments/:id/submit",
  authorizeRoles("student"),
  validate({ params: idParamSchema, body: submitAssignmentSchema }),
  postSubmission
);
router.patch(
  "/submissions/:id/grade",
  authorizeRoles("super_admin", "college_admin", "hod", "faculty"),
  validate({ params: idParamSchema, body: gradeSubmissionSchema }),
  postGradeSubmission
);

router.get("/study-materials", fetchStudyMaterials);
router.post(
  "/study-materials",
  authorizeRoles("super_admin", "college_admin", "hod", "faculty"),
  validate({ body: createStudyMaterialSchema }),
  addStudyMaterial
);
router.delete(
  "/study-materials/:id",
  authorizeRoles("super_admin", "college_admin", "hod", "faculty"),
  validate({ params: idParamSchema }),
  removeStudyMaterial
);

// Notices
router.get("/notices", fetchNotices);
router.post(
  "/notices",
  authorizeRoles("super_admin", "college_admin", "principal", "hod", "placement_officer"),
  validate({ body: createNoticeSchema }),
  addNotice
);
router.delete(
  "/notices/:id",
  authorizeRoles("super_admin", "college_admin", "principal"),
  validate({ params: idParamSchema }),
  removeNotice
);

// Leave Requests
router.get("/leaves", fetchLeaves);
router.post("/leaves", validate({ body: createLeaveSchema }), submitLeave);
router.patch(
  "/leaves/:id/review",
  authorizeRoles("super_admin", "college_admin", "principal", "hod"),
  validate({ params: idParamSchema, body: reviewLeaveSchema }),
  handleReviewLeave
);

// Parent Portal & Notifications
router.get("/parent-portal", authorizeRoles("parent"), fetchParentPortal);
router.get("/notifications", fetchNotifications);
router.patch("/notifications/:id/read", validate({ params: idParamSchema }), readNotification);
router.patch("/notifications/read-all", readAllNotifications);

// Hostel & Transport
router.get("/hostels", fetchHostels);
router.post(
  "/hostels/rooms",
  authorizeRoles("super_admin", "college_admin"),
  validate({ body: createHostelRoomSchema }),
  addHostelRoom
);
router.post(
  "/hostels/allocate",
  authorizeRoles("super_admin", "college_admin"),
  validate({ body: allocateHostelSchema }),
  assignHostelRoom
);

router.get("/transport", fetchTransport);
router.post(
  "/transport/routes",
  authorizeRoles("super_admin", "college_admin"),
  validate({ body: createTransportRouteSchema }),
  addTransportRoute
);
router.post(
  "/transport/allocate",
  authorizeRoles("super_admin", "college_admin"),
  validate({ body: allocateTransportSchema }),
  assignTransport
);

// Placements
router.get("/placements", fetchPlacements);
router.post(
  "/placements/drives",
  authorizeRoles("super_admin", "college_admin", "placement_officer"),
  validate({ body: createPlacementDriveSchema }),
  addPlacementDrive
);
router.post(
  "/placements/drives/:id/apply",
  authorizeRoles("student"),
  validate({ params: idParamSchema }),
  applyPlacement
);
router.patch(
  "/placements/applications/:id",
  authorizeRoles("super_admin", "college_admin", "placement_officer"),
  validate({ params: idParamSchema, body: updateApplicationStatusSchema }),
  updatePlacementApp
);

// Events & Complaints
router.get("/events", fetchEvents);
router.post(
  "/events",
  authorizeRoles("super_admin", "college_admin", "principal", "placement_officer"),
  validate({ body: createEventSchema }),
  addEvent
);
router.delete(
  "/events/:id",
  authorizeRoles("super_admin", "college_admin"),
  validate({ params: idParamSchema }),
  removeEvent
);

router.get("/complaints", fetchComplaints);
router.post("/complaints", validate({ body: createComplaintSchema }), submitComplaint);
router.patch(
  "/complaints/:id",
  authorizeRoles("super_admin", "college_admin", "principal", "hod"),
  validate({ params: idParamSchema, body: resolveComplaintSchema }),
  updateComplaint
);

// Security Audit Logs (Phase 13)
router.get(
  "/audit-logs",
  authorizeRoles("super_admin", "college_admin", "principal"),
  fetchAuditLogs
);

export default router;
