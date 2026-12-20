import { z } from "zod";
import { paginationQuerySchema } from "./common.validator.js";

export const DEGREE_LEVELS = ["diploma", "undergraduate", "postgraduate", "doctorate"];

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const courseIdParamSchema = z.object({
  courseId: z.coerce
    .number({ error: "Course ID must be a valid number" })
    .int()
    .positive(),
});

// Academic Years
export const createAcademicYearSchema = z
  .object({
    name: z
      .string({ error: "Academic year name is required" })
      .trim()
      .min(4, "Name must be at least 4 characters (e.g. 2026-2027)")
      .max(40),
    startDate: z
      .string()
      .regex(isoDateRegex, "Start date must be in YYYY-MM-DD format"),
    endDate: z
      .string()
      .regex(isoDateRegex, "End date must be in YYYY-MM-DD format"),
    isCurrent: z.boolean().optional().default(false),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: "End date must be after start date",
    path: ["endDate"],
  });

// Departments
export const createDepartmentSchema = z.object({
  code: z
    .string({ error: "Department code is required" })
    .trim()
    .toUpperCase()
    .min(2, "Code must be 2–20 characters")
    .max(20)
    .regex(/^[A-Z0-9_-]+$/, "Code may only contain letters, numbers, hyphens, or underscores"),
  name: z
    .string({ error: "Department name is required" })
    .trim()
    .min(3, "Department name must be at least 3 characters")
    .max(120),
  description: z.string().trim().max(1000).optional().nullable(),
  hodUserId: z.coerce.number().int().positive().optional().nullable(),
});

export const updateDepartmentSchema = createDepartmentSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "At least one field must be provided for update" }
);

// Courses
export const coursesQuerySchema = paginationQuerySchema.extend({
  departmentId: z.coerce.number().int().positive().optional(),
  degreeLevel: z.enum(DEGREE_LEVELS).optional(),
});

export const createCourseSchema = z.object({
  departmentId: z.coerce
    .number({ error: "Department is required" })
    .int()
    .positive("Select a valid department"),
  code: z
    .string({ error: "Course code is required" })
    .trim()
    .toUpperCase()
    .min(2, "Code must be 2–25 characters")
    .max(25)
    .regex(/^[A-Z0-9_-]+$/, "Code may only contain letters, numbers, hyphens, or underscores"),
  name: z
    .string({ error: "Course name is required" })
    .trim()
    .min(3, "Course name must be at least 3 characters")
    .max(150),
  degreeLevel: z.enum(DEGREE_LEVELS).default("undergraduate"),
  durationYears: z.coerce.number().int().min(1).max(8).default(4),
  totalSemesters: z.coerce.number().int().min(1).max(16).default(8),
  autoGenerateSemesters: z.boolean().optional().default(true),
});

export const updateCourseSchema = z.object({
  departmentId: z.coerce.number().int().positive().optional(),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2)
    .max(25)
    .regex(/^[A-Z0-9_-]+$/)
    .optional(),
  name: z.string().trim().min(3).max(150).optional(),
  degreeLevel: z.enum(DEGREE_LEVELS).optional(),
  durationYears: z.coerce.number().int().min(1).max(8).optional(),
  totalSemesters: z.coerce.number().int().min(1).max(16).optional(),
});

// Semesters
export const createSemesterSchema = z.object({
  semesterNumber: z.coerce
    .number({ error: "Semester number is required" })
    .int()
    .min(1)
    .max(16),
  name: z
    .string({ error: "Semester name is required" })
    .trim()
    .min(2, "Semester name is required")
    .max(60),
});
