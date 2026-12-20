import apiClient from "../api/axios";

// Subjects
export const fetchSubjects = (params = {}) =>
  apiClient.get("/subjects", { params }).then((r) => r.data);
export const createSubject = (payload) =>
  apiClient.post("/subjects", payload).then((r) => r.data);
export const deleteSubject = (id) =>
  apiClient.delete(`/subjects/${id}`).then((r) => r.data);

// Students
export const fetchStudentPortal = () =>
  apiClient.get("/students/me/overview").then((r) => r.data);
export const fetchStudents = (params = {}) =>
  apiClient.get("/students", { params }).then((r) => r.data);
export const fetchParentOptions = () =>
  apiClient.get("/students/parents").then((r) => r.data);
export const createStudent = (payload) =>
  apiClient.post("/students", payload).then((r) => r.data);
export const updateStudent = (id, payload) =>
  apiClient.put(`/students/${id}`, payload).then((r) => r.data);
export const enrollStudent = (id, payload) =>
  apiClient.post(`/students/${id}/enroll`, payload).then((r) => r.data);

// Faculty
export const fetchFacultyPortal = () =>
  apiClient.get("/faculty/me/overview").then((r) => r.data);
export const fetchFaculty = (params = {}) =>
  apiClient.get("/faculty", { params }).then((r) => r.data);
export const createFaculty = (payload) =>
  apiClient.post("/faculty", payload).then((r) => r.data);
export const fetchFacultyAssignments = (facultyId) =>
  apiClient
    .get("/faculty/assignments/list", { params: facultyId ? { facultyId } : {} })
    .then((r) => r.data);
export const assignFacultySubject = (payload) =>
  apiClient.post("/faculty/assignments", payload).then((r) => r.data);
export const removeFacultyAssignment = (id) =>
  apiClient.delete(`/faculty/assignments/${id}`).then((r) => r.data);

// Operations: Attendance & Timetable
export const fetchAttendance = (params = {}) =>
  apiClient.get("/operations/attendance", { params }).then((r) => r.data);
export const fetchAttendanceSummary = (params = {}) =>
  apiClient.get("/operations/attendance/summary", { params }).then((r) => r.data);
export const markAttendance = (payload) =>
  apiClient.post("/operations/attendance/mark", payload).then((r) => r.data);
export const fetchFacultyAttendance = (params = {}) =>
  apiClient.get("/operations/faculty-attendance", { params }).then((r) => r.data);
export const fetchFacultyAttendanceSummary = (params = {}) =>
  apiClient.get("/operations/faculty-attendance/summary", { params }).then((r) => r.data);
export const markFacultyAttendance = (payload) =>
  apiClient.post("/operations/faculty-attendance/mark", payload).then((r) => r.data);
export const fetchTimetable = (params = {}) =>
  apiClient.get("/operations/timetable", { params }).then((r) => r.data);
export const createTimetableSlot = (payload) =>
  apiClient.post("/operations/timetable", payload).then((r) => r.data);
export const deleteTimetableSlot = (id) =>
  apiClient.delete(`/operations/timetable/${id}`).then((r) => r.data);

// Exams & Marks
export const fetchExaminations = (params = {}) =>
  apiClient.get("/exams", { params }).then((r) => r.data);
export const createExamination = (payload) =>
  apiClient.post("/exams", payload).then((r) => r.data);
export const deleteExamination = (id) =>
  apiClient.delete(`/exams/${id}`).then((r) => r.data);
export const fetchExamMarks = (examId) =>
  apiClient.get(`/exams/${examId}/marks`).then((r) => r.data);
export const submitExamMarks = (examId, entries) =>
  apiClient.post(`/exams/${examId}/marks`, { entries }).then((r) => r.data);

// Finance: Fees & Payments
export const fetchFees = (params = {}) =>
  apiClient.get("/finance/fees", { params }).then((r) => r.data);
export const createFee = (payload) =>
  apiClient.post("/finance/fees", payload).then((r) => r.data);
export const fetchPayments = (params = {}) =>
  apiClient.get("/finance/payments", { params }).then((r) => r.data);
export const recordPayment = (payload) =>
  apiClient.post("/finance/payments", payload).then((r) => r.data);
export const getReceiptDownloadUrl = (paymentId) => {
  const base = import.meta.env.VITE_API_BASE_URL || "/api/v1";
  return `${base}/finance/payments/${paymentId}/receipt`;
};

// Library
export const fetchBooks = (params = {}) =>
  apiClient.get("/library/books", { params }).then((r) => r.data);
export const createBook = (payload) =>
  apiClient.post("/library/books", payload).then((r) => r.data);
export const deleteBook = (id) =>
  apiClient.delete(`/library/books/${id}`).then((r) => r.data);
export const fetchBookIssues = () =>
  apiClient.get("/library/issues").then((r) => r.data);
export const issueBook = (payload) =>
  apiClient.post("/library/issues", payload).then((r) => r.data);
export const returnBook = (id) =>
  apiClient.patch(`/library/issues/${id}/return`).then((r) => r.data);

// Campus, Learning, Notices, Leaves, Parent, Notifications, Audit, Reports
export const fetchAssignments = (subjectId) =>
  apiClient
    .get("/campus/assignments", { params: subjectId ? { subjectId } : {} })
    .then((r) => r.data);
export const createAssignment = (payload) =>
  apiClient.post("/campus/assignments", payload).then((r) => r.data);
export const fetchSubmissions = (assignmentId) =>
  apiClient.get(`/campus/assignments/${assignmentId}/submissions`).then((r) => r.data);
export const submitAssignment = (assignmentId, payload) =>
  apiClient.post(`/campus/assignments/${assignmentId}/submit`, payload).then((r) => r.data);
export const gradeSubmission = (submissionId, payload) =>
  apiClient.patch(`/campus/submissions/${submissionId}/grade`, payload).then((r) => r.data);

export const fetchStudyMaterials = (subjectId) =>
  apiClient
    .get("/campus/study-materials", { params: subjectId ? { subjectId } : {} })
    .then((r) => r.data);
export const createStudyMaterial = (payload) =>
  apiClient.post("/campus/study-materials", payload).then((r) => r.data);
export const deleteStudyMaterial = (id) =>
  apiClient.delete(`/campus/study-materials/${id}`).then((r) => r.data);

export const fetchNotices = () =>
  apiClient.get("/campus/notices").then((r) => r.data);
export const createNotice = (payload) =>
  apiClient.post("/campus/notices", payload).then((r) => r.data);
export const deleteNotice = (id) =>
  apiClient.delete(`/campus/notices/${id}`).then((r) => r.data);

export const fetchLeaves = () =>
  apiClient.get("/campus/leaves").then((r) => r.data);
export const applyLeave = (payload) =>
  apiClient.post("/campus/leaves", payload).then((r) => r.data);
export const reviewLeave = (id, payload) =>
  apiClient.patch(`/campus/leaves/${id}/review`, payload).then((r) => r.data);

export const fetchParentPortal = () =>
  apiClient.get("/campus/parent-portal").then((r) => r.data);

export const fetchNotifications = () =>
  apiClient.get("/campus/notifications").then((r) => r.data);
export const markNotificationRead = (id) =>
  apiClient.patch(`/campus/notifications/${id}/read`).then((r) => r.data);
export const markAllNotificationsRead = () =>
  apiClient.patch("/campus/notifications/read-all").then((r) => r.data);

export const fetchHostels = () =>
  apiClient.get("/campus/hostels").then((r) => r.data);
export const createHostelRoom = (payload) =>
  apiClient.post("/campus/hostels/rooms", payload).then((r) => r.data);
export const allocateHostel = (payload) =>
  apiClient.post("/campus/hostels/allocate", payload).then((r) => r.data);

export const fetchTransport = () =>
  apiClient.get("/campus/transport").then((r) => r.data);
export const createTransportRoute = (payload) =>
  apiClient.post("/campus/transport/routes", payload).then((r) => r.data);
export const allocateTransport = (payload) =>
  apiClient.post("/campus/transport/allocate", payload).then((r) => r.data);

export const fetchPlacements = () =>
  apiClient.get("/campus/placements").then((r) => r.data);
export const createPlacementDrive = (payload) =>
  apiClient.post("/campus/placements/drives", payload).then((r) => r.data);
export const applyPlacementDrive = (id) =>
  apiClient.post(`/campus/placements/drives/${id}/apply`).then((r) => r.data);
export const updatePlacementApplication = (id, payload) =>
  apiClient.patch(`/campus/placements/applications/${id}`, payload).then((r) => r.data);

export const fetchEvents = () =>
  apiClient.get("/campus/events").then((r) => r.data);
export const createEvent = (payload) =>
  apiClient.post("/campus/events", payload).then((r) => r.data);
export const deleteEvent = (id) =>
  apiClient.delete(`/campus/events/${id}`).then((r) => r.data);

export const fetchComplaints = () =>
  apiClient.get("/campus/complaints").then((r) => r.data);
export const submitComplaint = (payload) =>
  apiClient.post("/campus/complaints", payload).then((r) => r.data);
export const updateComplaint = (id, payload) =>
  apiClient.patch(`/campus/complaints/${id}`, payload).then((r) => r.data);

export const fetchAuditLogs = (params = {}) =>
  apiClient.get("/campus/audit-logs", { params }).then((r) => r.data);

export const fetchReportTypes = () =>
  apiClient.get("/reports/types").then((r) => r.data);
export const previewReport = (type) =>
  apiClient.get(`/reports/${type}/preview`).then((r) => r.data);
export const getReportDownloadUrl = (type, format) => {
  const base = import.meta.env.VITE_API_BASE_URL || "/api/v1";
  return `${base}/reports/${type}/export?format=${format}`;
};
