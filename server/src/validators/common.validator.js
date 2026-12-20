import { z } from "zod";

/**
 * Standard numeric positive ID parameter validator (e.g. /students/:id).
 */
export const idParamSchema = z.object({
  id: z.coerce
    .number({ error: "ID must be a valid number" })
    .int("ID must be an integer")
    .positive("ID must be greater than zero"),
});

/**
 * Reusable query-string schema for paginated, searchable, sortable list endpoints.
 */
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(120).optional().default(""),
  sortBy: z.string().trim().max(60).optional(),
  sortOrder: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase())
    .pipe(z.enum(["ASC", "DESC"]))
    .optional(),
});

/**
 * Query schema for filtering permissions by module.
 */
export const permissionsQuerySchema = paginationQuerySchema.extend({
  module: z.string().trim().max(60).optional().default(""),
});
