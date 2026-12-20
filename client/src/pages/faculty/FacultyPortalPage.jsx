import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Calendar,
  CalendarCheck2,
  ClipboardCheck,
  FileText,
  Megaphone,
  RefreshCw,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { fetchFacultyPortal } from "../../services/erpService";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import PageHeader from "../../components/ui/PageHeader";
import StatCard from "../../components/ui/StatCard";
import StatusBadge from "../../components/ui/StatusBadge";

/**
 * Faculty & HOD Portal Dashboard (Section 8).
 */
export default function FacultyPortalPage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPortal = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchFacultyPortal();
      setData(res?.data || null);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load faculty portal.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  if (!loading && data && !data.profileFound) {
    return (
      <div className="space-y-4">
        <PageHeader title="Faculty Portal" subtitle="Faculty profile not linked yet." />
        <Alert tone="warning" title="Faculty Profile Required">
          Run <code>npm.cmd run db:seed:demo</code> or ask an Admin to create your faculty record.
        </Alert>
      </div>
    );
  }

  const fac = data?.faculty;

  return (
    <div className="space-y-6">
      <PageHeader
        title={fac ? `Prof. ${fac.fullName}` : "Faculty Portal"}
        subtitle={
          fac
            ? `${fac.employeeCode} • ${fac.designation} • ${fac.departmentName}`
            : "Loading faculty workspace..."
        }
        badge={fac?.departmentCode || "Faculty"}
        badgeTone="navy"
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} loading={loading} onClick={loadPortal}>
              Refresh
            </Button>
            <Button
              variant="outline"
              icon={CalendarCheck2}
              onClick={() => navigate("/operations/attendance")}
            >
              Mark Attendance
            </Button>
            <Button
              variant="primary"
              icon={FileText}
              onClick={() => navigate("/learning")}
            >
              Assignments &amp; Materials
            </Button>
          </>
        }
      />

      {error && <Alert tone="error" title="Error">{error}</Alert>}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="My Attendance"
          value={loading ? "—" : `${data?.attendance?.percentage ?? 100}%`}
          subtitle={`${data?.attendance?.presentDays ?? 0} / ${data?.attendance?.totalDays ?? 0} working days`}
          icon={CalendarCheck2}
          badgeText="Faculty"
          badgeTone={(data?.attendance?.percentage ?? 100) >= 75 ? "success" : "warning"}
        />
        <StatCard
          label="Assigned Subjects"
          value={loading ? "—" : data?.assignedSubjects?.length ?? 0}
          subtitle="Active teaching allocations"
          icon={BookOpen}
          badgeText="Classes"
          badgeTone="navy"
        />
        <StatCard
          label="Weekly Slots"
          value={loading ? "—" : data?.timetable?.length ?? 0}
          subtitle="Scheduled timetable periods"
          icon={Calendar}
          badgeText="Timetable"
          badgeTone="info"
        />
        <StatCard
          label="Active Assignments"
          value={loading ? "—" : data?.assignments?.length ?? 0}
          subtitle={`${data?.notices?.length ?? 0} department notices`}
          icon={ClipboardCheck}
          badgeText="Grading"
          badgeTone="success"
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="My Assigned Subjects & Classes" icon={BookOpen} />
          <CardContent className="space-y-2.5">
            {data?.assignedSubjects?.length > 0 ? (
              data.assignedSubjects.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-xs dark:border-slate-800"
                >
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {s.subjectCode} — {s.subjectName}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {s.courseName} • {s.semesterName} • {s.academicYearName}
                    </p>
                  </div>
                  <StatusBadge tone="navy">Sec {s.section}</StatusBadge>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500">No subjects assigned yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="My Teaching Timetable" icon={Calendar} />
          <CardContent className="space-y-2.5">
            {data?.timetable?.length > 0 ? (
              data.timetable.map((slot) => (
                <div
                  key={slot.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div>
                    <p className="font-semibold capitalize text-slate-900 dark:text-white">
                      {slot.dayOfWeek} • {slot.startTime}–{slot.endTime}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {slot.subjectCode} ({slot.courseCode} • {slot.semesterName})
                    </p>
                  </div>
                  <StatusBadge tone="info">Room {slot.roomNumber || "TBA"}</StatusBadge>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500">No timetable slots scheduled.</p>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
