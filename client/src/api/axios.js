import axios from "axios";

/**
 * Shared Axios instance for all backend REST API requests.
 * `withCredentials: true` ensures HTTP-only JWT cookies are sent automatically.
 */
const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api/v1",
  withCredentials: true,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

export default apiClient;
