import { ApiResponse } from "../utils/ApiResponse.js";
import { getHealthStatus } from "../services/health.service.js";

/**
 * GET /api/v1/health
 * Returns server status and live MySQL connection diagnostics.
 */
export async function checkHealth(_req, res, next) {
  try {
    const health = await getHealthStatus();
    res
      .status(200)
      .json(new ApiResponse(200, "API server is running smoothly", health));
  } catch (error) {
    next(error);
  }
}
