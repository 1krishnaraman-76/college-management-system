import apiClient from "../api/axios";

/**
 * Signs in with email and password; backend sets an HTTP-only JWT cookie.
 */
export async function loginRequest(credentials) {
  const response = await apiClient.post("/auth/login", credentials);
  return response.data;
}

/**
 * Clears the HTTP-only auth cookie on the backend.
 */
export async function logoutRequest() {
  const response = await apiClient.post("/auth/logout");
  return response.data;
}

/**
 * Fetches the currently authenticated user's profile, roles, and permissions.
 */
export async function fetchCurrentUser() {
  const response = await apiClient.get("/auth/me");
  return response.data;
}

/**
 * Fetches live role dashboard summary & personal audit activity from MySQL.
 */
export async function fetchRoleDashboardSummary() {
  const response = await apiClient.get("/auth/dashboard-summary");
  return response.data;
}

/**
 * Admin-only: creates a new user account with a role.
 */
export async function createUserRequest(payload) {
  const response = await apiClient.post("/auth/users", payload);
  return response.data;
}

/**
 * Updates the current user's password.
 */
export async function changePasswordRequest(payload) {
  const response = await apiClient.post("/auth/change-password", payload);
  return response.data;
}
