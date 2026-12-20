import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  getApiCapabilities,
  listPermissions,
  listRoles,
} from "../services/meta.service.js";

/**
 * GET /api/v1/meta/capabilities
 * Returns standard pagination, file upload, and security policy metadata.
 */
export const fetchCapabilities = asyncHandler(async (_req, res) => {
  const data = getApiCapabilities();
  res.status(200).json(new ApiResponse(200, "API capabilities fetched", data));
});

/**
 * GET /api/v1/meta/roles
 * Paginated, searchable list of seeded RBAC roles.
 */
export const fetchRoles = asyncHandler(async (req, res) => {
  const queryParams = req.validated?.query || req.query;
  const data = await listRoles(queryParams);
  res.status(200).json(new ApiResponse(200, "Roles fetched successfully", data));
});

/**
 * GET /api/v1/meta/permissions
 * Paginated, filterable list of seeded RBAC permissions.
 */
export const fetchPermissions = asyncHandler(async (req, res) => {
  const queryParams = req.validated?.query || req.query;
  const data = await listPermissions(queryParams);
  res
    .status(200)
    .json(new ApiResponse(200, "Permissions fetched successfully", data));
});
