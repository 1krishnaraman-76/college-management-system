import { z } from "zod";
import { ROLE_SLUGS } from "./auth.validator.js";
import { paginationQuerySchema } from "./common.validator.js";

export const usersQuerySchema = paginationQuerySchema.extend({
  role: z.enum(ROLE_SLUGS).optional(),
  status: z.enum(["active", "inactive"]).optional(),
});

export const updateUserStatusSchema = z.object({
  isActive: z.boolean({ error: "isActive boolean is required" }),
});

export const updateUserRoleSchema = z.object({
  roleSlug: z.enum(ROLE_SLUGS, { error: "Select a valid role" }),
});

export const updateSettingsSchema = z.object({
  settings: z
    .array(
      z.object({
        key: z.string().trim().min(2).max(100),
        value: z.string().trim().max(2000),
      })
    )
    .min(1, "Provide at least one setting to update"),
});
