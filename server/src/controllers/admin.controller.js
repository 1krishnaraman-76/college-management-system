import {
  getAdminOverview,
  listSystemSettings,
  listUsers,
  updateSystemSettings,
  updateUserPrimaryRole,
  updateUserStatus,
} from "../services/admin.service.js";
import { extractRequestContext } from "../services/audit.service.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const fetchAdminOverview = asyncHandler(async (_req, res) => {
  const data = await getAdminOverview();
  res.status(200).json(new ApiResponse(200, "Admin overview fetched", data));
});

export const fetchUsers = asyncHandler(async (req, res) => {
  const queryParams = req.validated?.query || req.query;
  const data = await listUsers(queryParams);
  res.status(200).json(new ApiResponse(200, "Users fetched", data));
});

export const changeUserStatus = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const { isActive } = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const user = await updateUserStatus({
    targetUserId: id,
    isActive,
    actorUserId: req.user.id,
    ...ctx,
  });
  res.status(200).json(new ApiResponse(200, "User status updated", { user }));
});

export const changeUserRole = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const { roleSlug } = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const user = await updateUserPrimaryRole({
    targetUserId: id,
    roleSlug,
    actorUserId: req.user.id,
    ...ctx,
  });
  res.status(200).json(new ApiResponse(200, "User role updated", { user }));
});

export const fetchSettings = asyncHandler(async (_req, res) => {
  const items = await listSystemSettings();
  res.status(200).json(new ApiResponse(200, "System settings fetched", { items }));
});

export const saveSettings = asyncHandler(async (req, res) => {
  const { settings } = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const items = await updateSystemSettings({
    settings,
    actorUserId: req.user.id,
    ...ctx,
  });
  res.status(200).json(new ApiResponse(200, "System settings saved", { items }));
});
