import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import AppLayout from "./components/layout/AppLayout";
import { useAuth } from "./context/AuthContext";
import ComponentsShowcasePage from "./pages/ComponentsShowcasePage";
import DashboardOverviewPage from "./pages/DashboardOverviewPage";
import LoginPage from "./pages/LoginPage";
import ModulesRoadmapPage from "./pages/ModulesRoadmapPage";
import RoleDashboardPage from "./pages/RoleDashboardPage";
import SystemSetupPage from "./pages/SystemSetupPage";
import UnauthorizedPage from "./pages/UnauthorizedPage";
import AdminDashboardPage from "./pages/admin/AdminDashboardPage";
import CoursesSemestersPage from "./pages/admin/CoursesSemestersPage";
import DepartmentsPage from "./pages/admin/DepartmentsPage";
import SystemSettingsPage from "./pages/admin/SystemSettingsPage";
import UsersManagementPage from "./pages/admin/UsersManagementPage";
import CampusOperationsPage from "./pages/campus/CampusOperationsPage";
import LearningPortalPage from "./pages/campus/LearningPortalPage";
import ParentPortalPage from "./pages/campus/ParentPortalPage";
import FacultyManagementPage from "./pages/faculty/FacultyManagementPage";
import FacultyPortalPage from "./pages/faculty/FacultyPortalPage";
import FeesPaymentsPage from "./pages/finance/FeesPaymentsPage";
import LibraryPage from "./pages/library/LibraryPage";
import AttendanceTimetablePage from "./pages/operations/AttendanceTimetablePage";
import ExamsResultsPage from "./pages/operations/ExamsResultsPage";
import ReportsAuditPage from "./pages/reports/ReportsAuditPage";
import StudentPortalPage from "./pages/students/StudentPortalPage";
import StudentsManagementPage from "./pages/students/StudentsManagementPage";

function HomeDashboard() {
  const { hasRole } = useAuth();
  if (hasRole("super_admin", "college_admin", "principal")) {
    return <AdminDashboardPage />;
  }
  if (hasRole("student")) {
    return <StudentPortalPage />;
  }
  if (hasRole("faculty", "hod")) {
    return <FacultyPortalPage />;
  }
  if (hasRole("parent")) {
    return <ParentPortalPage />;
  }
  if (hasRole("accountant")) {
    return <FeesPaymentsPage />;
  }
  if (hasRole("librarian")) {
    return <LibraryPage />;
  }
  if (hasRole("placement_officer")) {
    return <CampusOperationsPage defaultTab="placements" />;
  }
  return <RoleDashboardPage />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<HomeDashboard />} />
        <Route path="/shell-overview" element={<DashboardOverviewPage />} />
        <Route path="/components" element={<ComponentsShowcasePage />} />
        <Route path="/modules" element={<ModulesRoadmapPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />

        {/* Phase 6: Admin & Academic Structure */}
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={["super_admin", "college_admin", "principal"]}>
              <AdminDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/departments"
          element={
            <ProtectedRoute allowedRoles={["super_admin", "college_admin"]}>
              <DepartmentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/courses"
          element={
            <ProtectedRoute allowedRoles={["super_admin", "college_admin"]}>
              <CoursesSemestersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/users"
          element={
            <ProtectedRoute allowedRoles={["super_admin", "college_admin"]}>
              <UsersManagementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/settings"
          element={
            <ProtectedRoute allowedRoles={["super_admin", "college_admin", "principal"]}>
              <SystemSettingsPage />
            </ProtectedRoute>
          }
        />

        {/* Phase 7 & 8: Students, Faculty & Subjects */}
        <Route
          path="/students"
          element={
            <ProtectedRoute
              allowedRoles={[
                "super_admin",
                "college_admin",
                "principal",
                "hod",
                "faculty",
                "accountant",
                "librarian",
                "placement_officer",
              ]}
            >
              <StudentsManagementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/faculty"
          element={
            <ProtectedRoute
              allowedRoles={["super_admin", "college_admin", "principal", "hod", "faculty"]}
            >
              <FacultyManagementPage />
            </ProtectedRoute>
          }
        />

        {/* Phase 9 & 10: Attendance, Timetable, Exams & Results */}
        <Route
          path="/operations/attendance"
          element={
            <ProtectedRoute
              allowedRoles={["super_admin", "college_admin", "principal", "hod", "faculty", "student"]}
            >
              <AttendanceTimetablePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/operations/exams"
          element={
            <ProtectedRoute
              allowedRoles={["super_admin", "college_admin", "principal", "hod", "faculty", "student"]}
            >
              <ExamsResultsPage />
            </ProtectedRoute>
          }
        />

        {/* Phase 11: Finance & Library */}
        <Route
          path="/finance"
          element={
            <ProtectedRoute
              allowedRoles={["super_admin", "college_admin", "principal", "accountant"]}
            >
              <FeesPaymentsPage />
            </ProtectedRoute>
          }
        />
        <Route path="/library" element={<LibraryPage />} />

        {/* Phase 12 & 13: Campus, LMS, Parent Portal, Reports & Audit Logs */}
        <Route path="/campus" element={<CampusOperationsPage />} />
        <Route path="/learning" element={<LearningPortalPage />} />
        <Route
          path="/parent-portal"
          element={
            <ProtectedRoute allowedRoles={["parent"]}>
              <ParentPortalPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/reports"
          element={
            <ProtectedRoute
              allowedRoles={[
                "super_admin",
                "college_admin",
                "principal",
                "hod",
                "accountant",
                "librarian",
                "placement_officer",
              ]}
            >
              <ReportsAuditPage />
            </ProtectedRoute>
          }
        />

        <Route path="/portal/:roleSlug" element={<RoleDashboardPage />} />
        <Route
          path="/system-health"
          element={
            <ProtectedRoute allowedRoles={["super_admin", "college_admin", "principal"]}>
              <SystemSetupPage />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
