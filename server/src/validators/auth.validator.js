import { z } from "zod";

export const ROLE_SLUGS = [
  "super_admin",
  "college_admin",
  "principal",
  "hod",
  "faculty",
  "student",
  "accountant",
  "librarian",
  "parent",
  "placement_officer",
];

const emailSchema = z
  .string({ error: "Email is required" })
  .trim()
  .toLowerCase()
  .email("Enter a valid email address");

const strongPasswordSchema = z
  .string({ error: "Password is required" })
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters")
  .regex(/[A-Z]/, "Password must include at least one uppercase letter")
  .regex(/[a-z]/, "Password must include at least one lowercase letter")
  .regex(/[0-9]/, "Password must include at least one number");

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ error: "Password is required" })
    .min(1, "Password is required")
    .max(72, "Password is too long"),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ error: "Current password is required" })
      .min(1, "Current password is required"),
    newPassword: strongPasswordSchema,
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "New password must be different from your current password",
    path: ["newPassword"],
  });

export const createUserSchema = z.object({
  email: emailSchema,
  password: strongPasswordSchema,
  firstName: z.string().trim().min(2, "First name is too short").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  phone: z.string().trim().max(25).optional().nullable(),
  roleSlug: z.enum(ROLE_SLUGS, {
    error: "Invalid role selected",
  }),
});
