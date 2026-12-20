import { z } from "zod";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

// Assignments & Submissions
export const createAssignmentSchema = z.object({
  subjectId: z.coerce.number().int().positive(),
  academicYearId: z.coerce.number().int().positive(),
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(2000).optional().nullable(),
  dueDate: z.string().trim().min(10).max(30),
  maxScore: z.coerce.number().positive().max(1000).default(100),
  attachmentUrl: z.string().trim().max(500).optional().nullable(),
});

export const submitAssignmentSchema = z.object({
  submissionText: z.string().trim().min(2, "Provide submission notes or answer").max(5000),
  submissionUrl: z.string().trim().max(500).optional().nullable(),
});

export const gradeSubmissionSchema = z.object({
  score: z.coerce.number().min(0).max(1000),
  feedback: z.string().trim().max(1000).optional().nullable(),
});

// Study Materials
export const createStudyMaterialSchema = z.object({
  subjectId: z.coerce.number().int().positive(),
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(1000).optional().nullable(),
  fileUrl: z.string().trim().min(3, "Material URL or path is required").max(500),
  fileType: z.string().trim().max(40).default("PDF"),
});

// Notices
export const createNoticeSchema = z.object({
  title: z.string().trim().min(3).max(200),
  content: z.string().trim().min(5).max(5000),
  departmentId: z.coerce.number().int().positive().optional().nullable(),
  isPinned: z.boolean().optional().default(false),
});

// Leave Requests
export const createLeaveSchema = z
  .object({
    leaveType: z.enum(["sick", "casual", "academic", "emergency", "other"]).default("casual"),
    startDate: z.string().regex(isoDateRegex, "Start date must be YYYY-MM-DD"),
    endDate: z.string().regex(isoDateRegex, "End date must be YYYY-MM-DD"),
    reason: z.string().trim().min(5).max(1000),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

export const reviewLeaveSchema = z.object({
  status: z.enum(["approved", "rejected", "cancelled"]),
  reviewNotes: z.string().trim().max(255).optional().nullable(),
});

// Hostel
export const createHostelRoomSchema = z.object({
  hostelName: z.string().trim().min(2).max(100),
  roomNumber: z.string().trim().min(1).max(30),
  roomType: z.enum(["single", "double", "triple", "dormitory"]).default("double"),
  capacity: z.coerce.number().int().min(1).max(20).default(2),
  monthlyFee: z.coerce.number().min(0).default(0),
});

export const allocateHostelSchema = z.object({
  roomId: z.coerce.number().int().positive(),
  studentId: z.coerce.number().int().positive(),
  allocatedOn: z.string().regex(isoDateRegex).optional(),
});

// Transport
export const createTransportRouteSchema = z.object({
  routeCode: z.string().trim().toUpperCase().min(2).max(30),
  routeName: z.string().trim().min(3).max(150),
  vehicleNumber: z.string().trim().min(3).max(40),
  driverName: z.string().trim().min(2).max(100),
  driverPhone: z.string().trim().max(25).optional().nullable(),
  stopsSummary: z.string().trim().max(1000).optional().nullable(),
  monthlyFee: z.coerce.number().min(0).default(0),
});

export const allocateTransportSchema = z.object({
  routeId: z.coerce.number().int().positive(),
  studentId: z.coerce.number().int().positive(),
  pickupStop: z.string().trim().min(2).max(120),
  allocatedOn: z.string().regex(isoDateRegex).optional(),
});

// Placements
export const createPlacementDriveSchema = z.object({
  companyName: z.string().trim().min(2).max(150),
  jobRole: z.string().trim().min(2).max(150),
  packageLpa: z.coerce.number().min(0).max(200).optional().nullable(),
  eligibilityCgpa: z.coerce.number().min(0).max(10).default(0),
  driveDate: z.string().regex(isoDateRegex, "Drive date must be YYYY-MM-DD"),
  location: z.string().trim().max(120).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
});

export const updateApplicationStatusSchema = z.object({
  status: z.enum(["applied", "shortlisted", "selected", "rejected"]),
  remarks: z.string().trim().max(255).optional().nullable(),
});

// Events & Complaints
export const createEventSchema = z.object({
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().max(2000).optional().nullable(),
  eventType: z.string().trim().min(2).max(60),
  venue: z.string().trim().max(150).optional().nullable(),
  startDatetime: z.string().trim().min(10).max(30),
  endDatetime: z.string().trim().min(10).max(30),
  organizerDepartmentId: z.coerce.number().int().positive().optional().nullable(),
});

export const createComplaintSchema = z.object({
  category: z.string().trim().min(2).max(80),
  subject: z.string().trim().min(3).max(180),
  description: z.string().trim().min(5).max(3000),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
});

export const resolveComplaintSchema = z.object({
  status: z.enum(["open", "in_progress", "resolved", "closed"]),
  resolutionNotes: z.string().trim().max(2000).optional().nullable(),
});
