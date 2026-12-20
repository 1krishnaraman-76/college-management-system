import apiClient from "../api/axios";

/**
 * Fetches live server health status from GET /api/v1/health.
 */
export async function fetchHealthStatus() {
  const response = await apiClient.get("/health");
  return response.data;
}

/**
 * Fetches live MySQL connection, migrated tables, and RBAC seed counts
 * from GET /api/v1/database/status.
 */
export async function fetchDatabaseStatus() {
  const response = await apiClient.get("/database/status");
  return response.data;
}
