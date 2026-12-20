import apiClient from "../api/axios";

// Admin Overview & Users
export async function fetchAdminOverview() {
  const res = await apiClient.get("/admin/overview");
  return res.data;
}

export async function fetchAdminUsers(params = {}) {
  const res = await apiClient.get("/admin/users", { params });
  return res.data;
}

export async function toggleUserStatus(userId, isActive) {
  const res = await apiClient.patch(`/admin/users/${userId}/status`, { isActive });
  return res.data;
}

export async function changeUserRole(userId, roleSlug) {
  const res = await apiClient.patch(`/admin/users/${userId}/role`, { roleSlug });
  return res.data;
}

// System Settings
export async function fetchSystemSettings() {
  const res = await apiClient.get("/admin/settings");
  return res.data;
}

export async function updateSystemSettings(settings) {
  const res = await apiClient.put("/admin/settings", { settings });
  return res.data;
}

// Academic Years
export async function fetchAcademicYears() {
  const res = await apiClient.get("/academics/years");
  return res.data;
}

export async function createAcademicYear(payload) {
  const res = await apiClient.post("/academics/years", payload);
  return res.data;
}

export async function activateAcademicYear(yearId) {
  const res = await apiClient.patch(`/academics/years/${yearId}/set-current`);
  return res.data;
}

export async function deleteAcademicYear(yearId) {
  const res = await apiClient.delete(`/academics/years/${yearId}`);
  return res.data;
}

// Departments
export async function fetchDepartments(params = {}) {
  const res = await apiClient.get("/academics/departments", { params });
  return res.data;
}

export async function fetchHodCandidates() {
  const res = await apiClient.get("/academics/departments/hod-candidates");
  return res.data;
}

export async function createDepartment(payload) {
  const res = await apiClient.post("/academics/departments", payload);
  return res.data;
}

export async function updateDepartment(id, payload) {
  const res = await apiClient.put(`/academics/departments/${id}`, payload);
  return res.data;
}

export async function deleteDepartment(id) {
  const res = await apiClient.delete(`/academics/departments/${id}`);
  return res.data;
}

// Courses & Semesters
export async function fetchCourses(params = {}) {
  const res = await apiClient.get("/academics/courses", { params });
  return res.data;
}

export async function createCourse(payload) {
  const res = await apiClient.post("/academics/courses", payload);
  return res.data;
}

export async function updateCourse(id, payload) {
  const res = await apiClient.put(`/academics/courses/${id}`, payload);
  return res.data;
}

export async function deleteCourse(id) {
  const res = await apiClient.delete(`/academics/courses/${id}`);
  return res.data;
}

export async function fetchCourseSemesters(courseId) {
  const res = await apiClient.get(`/academics/courses/${courseId}/semesters`);
  return res.data;
}

export async function createCourseSemester(courseId, payload) {
  const res = await apiClient.post(`/academics/courses/${courseId}/semesters`, payload);
  return res.data;
}

export async function deleteSemester(semesterId) {
  const res = await apiClient.delete(`/academics/semesters/${semesterId}`);
  return res.data;
}
