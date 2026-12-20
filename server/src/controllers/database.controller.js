import { ApiResponse } from "../utils/ApiResponse.js";
import { getDatabaseStatus } from "../services/database.service.js";

/**
 * GET /api/v1/database/status
 * Returns live MySQL connection details, migrated tables, and seeded RBAC roles.
 */
export async function inspectDatabase(_req, res, next) {
  try {
    const status = await getDatabaseStatus();
    const message =
      status.connection.status === "connected"
        ? `Connected to MySQL (${status.tableCount} tables found)`
        : "MySQL is not connected yet";

    res.status(200).json(new ApiResponse(200, message, status));
  } catch (error) {
    next(error);
  }
}
