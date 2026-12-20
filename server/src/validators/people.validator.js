import { z } from "zod";
import { paginationQuerySchema } from "./common.validator.js";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

// ----------------------------------------------------------------------------
// SUBJECTS (Phase 8)
// ----------------------------------------------------------------------------
export const subjectsQuerySchema = paginationQuerySchema.extend({
  departmentId: z.coerce.number().int().positive().optional(),
  courseId: z.coerce.number().int().positive().optional(),
  semesterId: z.coerce.number().int().positive().optional(),
});

export const createSubjectSchema = z.object({
  departmentId: z.coerce.number().int().positive("Department is required"),
  courseId: z.coerce.number().int().positive("Course is required"),
  semesterId: z.coerce.number().int().positive("Semester is required"),
  code: z
    .string({ error: "Subject code is required" })
    .trim()
    .toUpperCase()
    .min(2)
    .max(30)
    .regex(/^[A-Z0-9_-]+$/, "Code may only contain letters, numbers, hyphens, or underscores"),
  name: z.string({ error: "Subject name is required" }).trim().min(2).max(150),
  credits: z.coerce.number().min(0.5).max(12).default(3),
  subjectType: z.enum(["theory", "practical", "elective", "project"]).default("theory"),
});

export const updateSubjectSchema = createSubjectSchema.partial().refine(
  (d) => Object.keys(d).length > 0,
  { message: "Provide at least one field to update" }
);

// ----------------------------------------------------------------------------
// STUDENTS & ENROLLMENTS (Phase 7)
// ----------------------------------------------------------------------------
export const studentsQuerySchema = paginationQuerySchema.extend({
  departmentId: z.coerce.number().int().positive().optional(),
  courseId: z.coerce.number().int().positive().optional(),
  semesterId: z.coerce.number().int().positive().optional(),
  status: z.enum(["active", "graduated", "suspended", "dropped"]).optional(),
});

export const createStudentSchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid student email is required"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72)
    .regex(/[A-Z]/, "Must include uppercase letter")
    .regex(/[a-z]/, "Must include lowercase letter")
    .regex(/[0-9]/, "Must include a number"),
  firstName: z.string().trim().min(2).max(80),
  lastName: z.string().trim().min(1).max(80),
  phone: z.string().trim().max(25).optional().nullable(),
  departmentId: z.coerce.number().int().positive("Department is required"),
  courseId: z.coerce.number().int().positive("Course is required"),
  currentSemesterId: z.coerce.number().int().positive("Semester is required"),
  academicYearId: z.coerce.number().int().positive("Academic year is required"),
  rollNumber: z.string().trim().toUpperCase().min(2).max(40),
  registrationNumber: z.string().trim().toUpperCase().min(2).max(50),
  admissionDate: z.string().regex(isoDateRegex, "Admission date must be YYYY-MM-DD"),
  dateOfBirth: z.string().regex(isoDateRegex).optional().nullable(),
  gender: z.enum(["male", "female", "other"]).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  parentId: z.coerce.number().int().positive().optional().nullable(),
});

export const updateStudentSchema = z.object({
  firstName: z.string().trim().min(2).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  phone: z.string().trim().max(25).optional().nullable(),
  departmentId: z.coerce.number().int().positive().optional(),
  courseId: z.coerce.number().int().positive().optional(),
  currentSemesterId: z.coerce.number().int().positive().optional(),
  parentId: z.coerce.number().int().positive().optional().nullable(),
  dateOfBirth: z.string().regex(isoDateRegex).optional().nullable(),
  gender: z.enum(["male", "female", "other"]).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  status: z.enum(["active", "graduated", "suspended", "dropped"]).optional(),
});

export const enrollStudentSchema = z.object({
  courseId: z.coerce.number().int().positive(),
  semesterId: z.coerce.number().int().positive(),
  academicYearId: z.coerce.number().int().positive(),
  enrolledOn: z.string().regex(isoDateRegex).optional(),
});

// ----------------------------------------------------------------------------
// FACULTY & SUBJECT ASSIGNMENTS (Phase 8)
// ----------------------------------------------------------------------------
export const facultyQuerySchema = paginationQuerySchema.extend({
  departmentId: z.coerce.number().int().positive().optional(),
  status: z.enum(["active", "on_leave", "resigned", "retired"]).optional(),
});

export const createFacultySchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid faculty email is required"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72)
    .regex(/[A-Z]/, "Must include uppercase letter")
    .regex(/[a-z]/, "Must include lowercase letter")
    .regex(/[0-9]/, "Must include a number"),
  firstName: z.string().trim().min(2).max(80),
  lastName: z.string().trim().min(1).max(80),
  phone: z.string().trim().max(25).optional().nullable(),
  departmentId: z.coerce.number().int().positive("Department is required"),
  employeeCode: z.string().trim().toUpperCase().min(2).max(40),
  designation: z.string().trim().min(2).max(100),
  qualification: z.string().trim().max(150).optional().nullable(),
  specialization: z.string().trim().max(150).optional().nullable(),
  joiningDate: z.string().regex(isoDateRegex, "Joining date must be YYYY-MM-DD"),
  roleSlug: z.enum(["faculty", "hod"]).optional().default("faculty"),
});

export const updateFacultySchema = z.object({
  firstName: z.string().trim().min(2).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  phone: z.string().trim().max(25).optional().nullable(),
  departmentId: z.coerce.number().int().positive().optional(),
  designation: z.string().trim().min(2).max(100).optional(),
  qualification: z.string().trim().max(150).optional().nullable(),
  specialization: z.string().trim().max(150).optional().nullable(),
  status: z.enum(["active", "on_leave", "resigned", "retired"]).optional(),
});

export const assignFacultySubjectSchema = z.object({
  facultyId: z.coerce.number().int().positive("Faculty is required"),
  subjectId: z.coerce.number().int().positive("Subject is required"),
  academicYearId: z.coerce.number().int().positive("Academic year is required"),
  section: z.string().trim().toUpperCase().min(1).max(20).default("A"),
});
