import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  CalendarCheck2,
  CreditCard,
  GraduationCap,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { fetchAdminOverview } from "../../services/adminService";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import ChartCard from "../../components/ui/ChartCard";
import PageHeader from "../../components/ui/PageHeader";
import StatCard from "../../components/ui/StatCard";
import StatusBadge from "../../components/ui/StatusBadge";

/**
 * Executive Admin Dashboard (Phase 6) backed by live MySQL aggregates.
 */
export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const { user, hasRole } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [chartMetric, setChartMetric] = useState("courses");

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchAdminOverview();
      setOverview(res?.data || null);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Failed to load admin overview."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const kpis = overview?.kpis || {};
  const isAdmin = hasRole("super_admin", "college_admin");

  const quickActions = [
    {
      label: "Department Management",
      description: "Create departments & assign HODs",
      icon: Building2,
      to: "/admin/departments",
    },
    {
      label: "Courses & Semesters",
      description: "Manage degree programs & academic years",
      icon: BookOpen,
      to: "/admin/courses",
    },
    ...(isAdmin
      ? [
          {
            label: "Users & RBAC Roles",
            description: "Manage accounts, roles & active status",
            icon: Users,
            to: "/admin/users",
          },
          {
            label: "System Settings",
            description: "Institution profile, attendance & grading rules",
            icon: Settings,
            to: "/admin/settings",
          },
        ]
      : []),
  ];

  const chartData =
    overview?.departmentBreakdown?.length > 0
      ? overview.departmentBreakdown
      : [{ name: "No Depts", courses: 0, students: 0 }];

  const feeRatio =
    kpis.feesTotalDue > 0
      ? `${Math.round((kpis.feesTotalPaid / kpis.feesTotalDue) * 100)}% collected`
      : "No fee bills yet";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administration Command Center"
        subtitle={`Signed in as ${user?.fullName} • Academic Year: ${
          overview?.currentAcademicYear?.name || "Not configured"
        }`}
        badge={user?.primaryRole?.name || "Admin"}
        badgeTone="navy"
        actions={
          <>
            <Button
              variant="outline"
              icon={RefreshCw}
              loading={loading}
              onClick={loadOverview}
            >
              Refresh Metrics
            </Button>
            {isAdmin && (
              <Button
                variant="primary"
                icon={Building2}
                onClick={() => navigate("/admin/departments")}
              >
                Manage Departments
              </Button>
            )}
          </>
        }
      />

      {error && (
        <Alert tone="error" title="Could not load dashboard metrics">
          {error}
        </Alert>
      )}

      {/* Primary KPIs */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Total Students"
          value={loading ? "—" : kpis.totalStudents ?? 0}
          subtitle="Active enrolled students in MySQL"
          icon={GraduationCap}
          badgeText="Enrolled"
          badgeTone="navy"
        />
        <StatCard
          label="Total Faculty"
          value={loading ? "—" : kpis.totalFaculty ?? 0}
          subtitle={`${kpis.activeUsers ?? 0} active portal users total`}
          icon={Users}
          badgeText="Staff"
          badgeTone="info"
        />
        <StatCard
          label="Departments & Courses"
          value={
            loading
              ? "—"
              : `${kpis.totalDepartments ?? 0} / ${kpis.totalCourses ?? 0}`
          }
          subtitle="Departments / Active degree programs"
          icon={Building2}
          badgeText="Academic"
          badgeTone="success"
        />
        <StatCard
          label="Today's Attendance"
          value={
            loading
              ? "—"
              : kpis.attendanceRate !== null && kpis.attendanceRate !== undefined
              ? `${kpis.attendanceRate}%`
              : "—"
          }
          subtitle={`${kpis.attendanceMarkedToday ?? 0} attendance records today`}
          icon={CalendarCheck2}
          badgeText="Monitor"
          badgeTone="warning"
        />
        <StatCard
          label="Fees Collected"
          value={
            loading
              ? "—"
              : `₹${Number(kpis.feesTotalPaid || 0).toLocaleString("en-IN")}`
          }
          subtitle={`Pending: ₹${Number(kpis.feesPending || 0).toLocaleString("en-IN")} (${feeRatio})`}
          icon={CreditCard}
          badgeText="Finance"
          badgeTone="success"
        />
        <StatCard
          label="Active RBAC Session"
          value={user?.primaryRole?.name || "Admin"}
          subtitle={`${user?.permissions?.length ?? 0} permissions active`}
          icon={ShieldCheck}
          badgeText="Protected"
          badgeTone="navy"
        />
      </section>

      {/* Chart + Quick Actions */}
      <section className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <ChartCard
            title="Academic Footprint by Department"
            subtitle="Live MySQL counts across configured departments"
            icon={BarChart3}
            data={chartData}
            dataKey={chartMetric}
            valueLabel={chartMetric === "courses" ? "Courses" : "Students"}
            action={
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setChartMetric("courses")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    chartMetric === "courses"
                      ? "bg-white text-blue-950 shadow-xs dark:bg-slate-900 dark:text-white"
                      : "text-slate-500 hover:text-slate-900 dark:text-slate-400"
                  }`}
                >
                  Courses
                </button>
                <button
                  type="button"
                  onClick={() => setChartMetric("students")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    chartMetric === "students"
                      ? "bg-white text-blue-950 shadow-xs dark:bg-slate-900 dark:text-white"
                      : "text-slate-500 hover:text-slate-900 dark:text-slate-400"
                  }`}
                >
                  Students
                </button>
              </div>
            }
          />
        </div>

        <Card className="lg:col-span-2">
          <CardHeader
            title="Admin Quick Actions"
            subtitle="Jump directly to institutional configuration tools"
          />
          <CardContent className="space-y-2.5">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.to}
                  type="button"
                  onClick={() => navigate(action.to)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-left transition hover:border-blue-950/25 hover:bg-white dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-blue-500/40 dark:hover:bg-slate-800"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-950/10 text-blue-950 dark:bg-blue-500/15 dark:text-blue-300">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        {action.label}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {action.description}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                </button>
              );
            })}
          </CardContent>
        </Card>
      </section>

      {/* Recent Admissions & Recent Audit Logs */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Recent Admissions"
            subtitle="Latest student enrollments from MySQL"
            icon={GraduationCap}
          />
          <CardContent>
            {overview?.recentAdmissions?.length > 0 ? (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {overview.recentAdmissions.map((student) => (
                  <li
                    key={student.id}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {student.studentName}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {student.rollNumber} • {student.departmentCode} — {student.courseName}
                      </p>
                    </div>
                    <StatusBadge tone="success">{student.status}</StatusBadge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No student admissions recorded yet. Use the Students page to admit students.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Recent System Activity"
            subtitle="Latest audit_logs events across all portals"
            icon={ShieldCheck}
          />
          <CardContent>
            {overview?.recentAudits?.length > 0 ? (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {overview.recentAudits.map((log) => (
                  <li
                    key={log.id}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {log.action}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {log.actorEmail || "System"} • {log.entityType}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {log.createdAt
                        ? new Date(log.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "—"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No audit logs recorded yet.
              </p>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
