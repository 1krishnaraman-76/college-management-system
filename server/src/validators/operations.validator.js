import { z } from "zod";
import { paginationQuerySchema } from "./common.validator.js";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

// Phase 9: Attendance & Timetable
export const markAttendanceSchema = z.object({
  subjectId: z.coerce.number().int().positive(),
  academicYearId: z.coerce.number().int().positive(),
  attendanceDate: z.string().regex(isoDateRegex, "Date must be YYYY-MM-DD"),
  records: z
    .array(
      z.object({
        studentId: z.coerce.number().int().positive(),
        status: z.enum(["present", "absent", "late", "excused"]),
        remarks: z.string().trim().max(255).optional().nullable(),
      })
    )
    .min(1, "At least one student attendance record is required"),
});

export const markFacultyAttendanceSchema = z.object({
  attendanceDate: z.string().regex(isoDateRegex, "Date must be YYYY-MM-DD"),
  records: z
    .array(
      z.object({
        facultyId: z.coerce.number().int().positive(),
        status: z.enum(["present", "absent", "late", "half_day", "on_leave"]),
        remarks: z.string().trim().max(255).optional().nullable(),
      })
    )
    .min(1, "At least one teacher attendance record is required"),
});

export const createTimetableSchema = z.object({
  courseId: z.coerce.number().int().positive(),
  semesterId: z.coerce.number().int().positive(),
  subjectId: z.coerce.number().int().positive(),
  facultyId: z.coerce.number().int().positive(),
  academicYearId: z.coerce.number().int().positive(),
  dayOfWeek: z.enum(["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]),
  startTime: z.string().regex(timeRegex, "Start time must be HH:MM"),
  endTime: z.string().regex(timeRegex, "End time must be HH:MM"),
  roomNumber: z.string().trim().max(30).optional().nullable(),
  section: z.string().trim().toUpperCase().min(1).max(20).default("A"),
});

// Phase 10: Examinations & Marks
export const createExamSchema = z.object({
  academicYearId: z.coerce.number().int().positive(),
  courseId: z.coerce.number().int().positive(),
  semesterId: z.coerce.number().int().positive(),
  subjectId: z.coerce.number().int().positive(),
  name: z.string().trim().min(2).max(120),
  examType: z.enum(["internal", "midterm", "final", "practical"]).default("final"),
  examDate: z.string().regex(isoDateRegex, "Exam date must be YYYY-MM-DD"),
  startTime: z.string().regex(timeRegex, "Start time must be HH:MM"),
  endTime: z.string().regex(timeRegex, "End time must be HH:MM"),
  maxMarks: z.coerce.number().positive().max(1000).default(100),
  passingMarks: z.coerce.number().min(0).max(1000).default(40),
  roomNumber: z.string().trim().max(30).optional().nullable(),
});

export const enterMarksSchema = z.object({
  entries: z
    .array(
      z.object({
        studentId: z.coerce.number().int().positive(),
        marksObtained: z.coerce.number().min(0),
        remarks: z.string().trim().max(255).optional().nullable(),
      })
    )
    .min(1, "Provide at least one student marks entry"),
});

// Phase 11: Fees, Payments & Library
export const feesQuerySchema = paginationQuerySchema.extend({
  status: z.enum(["pending", "partial", "paid", "overdue", "waived"]).optional(),
  studentId: z.coerce.number().int().positive().optional(),
});

export const createFeeSchema = z.object({
  studentId: z.coerce.number().int().positive(),
  academicYearId: z.coerce.number().int().positive(),
  semesterId: z.coerce.number().int().positive(),
  feeTitle: z.string().trim().min(2).max(120),
  amountDue: z.coerce.number().positive("Amount must be greater than 0"),
  dueDate: z.string().regex(isoDateRegex, "Due date must be YYYY-MM-DD"),
});

export const recordPaymentSchema = z.object({
  feeId: z.coerce.number().int().positive(),
  amountPaid: z.coerce.number().positive("Amount must be greater than 0"),
  paymentMethod: z.enum(["cash", "card", "upi", "bank_transfer", "online_gateway"]),
  transactionReference: z.string().trim().max(120).optional().nullable(),
});

export const createBookSchema = z.object({
  isbn: z.string().trim().min(5).max(30),
  title: z.string().trim().min(2).max(200),
  author: z.string().trim().min(2).max(150),
  publisher: z.string().trim().max(120).optional().nullable(),
  category: z.string().trim().max(80).optional().nullable(),
  totalCopies: z.coerce.number().int().min(1).max(500).default(1),
  shelfLocation: z.string().trim().max(50).optional().nullable(),
});

export const issueBookSchema = z.object({
  bookId: z.coerce.number().int().positive(),
  userId: z.coerce.number().int().positive(),
  dueDate: z.string().regex(isoDateRegex, "Due date must be YYYY-MM-DD"),
});
