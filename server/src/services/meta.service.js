import { query } from "../config/db.js";
import { UPLOAD_PROFILES } from "../middleware/upload.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";

const ROLE_SORT_COLUMNS = {
  id: "id",
  name: "name",
  slug: "slug",
  createdAt: "created_at",
};

const PERMISSION_SORT_COLUMNS = {
  id: "id",
  code: "code",
  module: "module",
  createdAt: "created_at",
};

/**
 * Returns static API architecture & validation conventions (does not require DB).
 */
export function getApiCapabilities() {
  return {
    pagination: {
      defaultPage: 1,
      defaultLimit: 10,
      maxLimit: 100,
    },
    uploads: {
      documentMaxBytes: UPLOAD_PROFILES.document.maxBytes,
      documentExtensions: Array.from(UPLOAD_PROFILES.document.allowedExtensions),
      imageMaxBytes: UPLOAD_PROFILES.image.maxBytes,
      imageExtensions: Array.from(UPLOAD_PROFILES.image.allowedExtensions),
    },
    security: {
      validation: "zod",
      rateLimiting: true,
      httpOnlyCookies: true,
      parameterizedSql: true,
    },
  };
}

/**
 * Lists seeded RBAC roles with pagination, search, and safe sorting.
 */
export async function listRoles(queryParams) {
  const { page, limit, offset, search, sortColumn, sortOrder } = parsePagination(
    queryParams,
    {
      allowedSortColumns: ROLE_SORT_COLUMNS,
      defaultSortBy: "id",
      defaultSortOrder: "ASC",
    }
  );

  const conditions = [];
  const params = [];

  if (search) {
    conditions.push("(name LIKE ? OR slug LIKE ? OR description LIKE ?)");
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [countRow] = await query(
    `SELECT COUNT(*) AS total FROM roles ${whereClause}`,
    params
  );

  const items = await query(
    `SELECT id, name, slug, description, created_at AS createdAt
     FROM roles
     ${whereClause}
     ORDER BY ${sortColumn} ${sortOrder}
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return {
    items,
    pagination: buildPaginationMeta({ total: countRow?.total || 0, page, limit }),
  };
}

/**
 * Lists seeded permissions with pagination, module filtering, search, and safe sorting.
 */
export async function listPermissions(queryParams) {
  const { page, limit, offset, search, sortColumn, sortOrder } = parsePagination(
    queryParams,
    {
      allowedSortColumns: PERMISSION_SORT_COLUMNS,
      defaultSortBy: "module",
      defaultSortOrder: "ASC",
    }
  );

  const conditions = [];
  const params = [];

  if (queryParams.module) {
    conditions.push("module = ?");
    params.push(queryParams.module);
  }

  if (search) {
    conditions.push("(code LIKE ? OR module LIKE ? OR description LIKE ?)");
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [countRow] = await query(
    `SELECT COUNT(*) AS total FROM permissions ${whereClause}`,
    params
  );

  const items = await query(
    `SELECT id, code, module, description, created_at AS createdAt
     FROM permissions
     ${whereClause}
     ORDER BY ${sortColumn} ${sortOrder}
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return {
    items,
    pagination: buildPaginationMeta({ total: countRow?.total || 0, page, limit }),
  };
}
