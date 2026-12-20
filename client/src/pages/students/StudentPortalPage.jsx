import { useCallback, useEffect, useState } from "react";
import {
  Award,
  BookMarked,
  Calendar,
  CalendarCheck2,
  ClipboardList,
  CreditCard,
  Download,
  FileText,
  Megaphone,
  RefreshCw,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  fetchStudentPortal,
  getReceiptDownloadUrl,
  submitAssignment,
} from "../../services/erpService";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { FormInput, FormTextarea } from "../../components/ui/FormField";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import StatCard from "../../components/ui/StatCard";
import StatusBadge from "../../components/ui/StatusBadge";

/**
 * Student Portal Dashboard (Section 7):
 * Profile, Attendance %, Timetable, Exam Schedule, SGPA/CGPA Results,
 * Fees & PDF Receipts, Assignments, Study Materials, Library & Notices.
 */
export default function StudentPortalPage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  const [submitTarget, setSubmitTarget] = useState(null);
  const [subText, setSubText] = useState("");
  const [subUrl, setSubUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadPortal = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchStudentPortal();
      setData(res?.data || null);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load student portal.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  const handleSubmitAssignment = async (e) => {
    e.preventDefault();
    if (!submitTarget || !subText.trim()) return;
    setSubmitting(true);
    try {
      await submitAssignment(submitTarget.id, {
        submissionText: subText.trim(),
        submissionUrl: subUrl.trim() || null,
      });
      setBanner(`Submitted "${submitTarget.title}".`);
      setSubmitTarget(null);
      setSubText("");
      setSubUrl("");
      await loadPortal();
    } catch (err) {
      setError(err.response?.data?.message || "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!loading && data && !data.profileFound) {
    return (
      <div className="space-y-4">
        <PageHeader title="Student Portal" subtitle="No linked student profile found yet." />
        <Alert tone="warning" title="Student Profile Not Linked">
          Your user account does not have a record in the <code>students</code> table yet.
          Run <code>npm.cmd run db:seed:demo</code> or ask an Admin to admit your profile.
        </Alert>
      </div>
    );
  }

  const st = data?.student;
  const att = data?.attendance || {};
  const acad = data?.academics || {};
  const fees = data?.finance?.fees || [];
  const payments = data?.finance?.payments || [];

  const pendingFees = fees.reduce(
    (sum, f) => sum + Math.max(0, Number(f.amountDue) - Number(f.amountPaid || 0)),
    0
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={st ? `Welcome, ${st.fullName}` : "Student Portal"}
        subtitle={
          st
            ? `${st.rollNumber} • ${st.departmentName} • ${st.courseName} (${st.semesterName})`
            : "Loading student academics..."
        }
        badge={st?.academicYearName || "Student"}
        badgeTone="navy"
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} loading={loading} onClick={loadPortal}>
              Refresh
            </Button>
            <Button variant="primary" onClick={() => navigate("/campus")}>
              Apply Leave / Campus
            </Button>
          </>
        }
      />

      {banner && <Alert tone="success" title="Success">{banner}</Alert>}
      {error && <Alert tone="error" title="Error">{error}</Alert>}

      {/* KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Attendance"
          value={loading ? "—" : `${att.overallPercentage ?? 100}%`}
          subtitle={`${att.attendedClasses ?? 0} / ${att.totalClasses ?? 0} classes attended`}
          icon={CalendarCheck2}
          badgeText={(att.overallPercentage ?? 100) >= 75 ? "Eligible" : "Low"}
          badgeTone={(att.overallPercentage ?? 100) >= 75 ? "success" : "danger"}
        />
        <StatCard
          label="SGPA / CGPA"
          value={
            loading
              ? "—"
              : `${acad.sgpa !== null && acad.sgpa !== undefined ? acad.sgpa : "—"} / ${
                  acad.cgpa !== null && acad.cgpa !== undefined ? acad.cgpa : "—"
                }`
          }
          subtitle="Current semester / Cumulative"
          icon={Award}
          badgeText="Results"
          badgeTone="navy"
        />
        <StatCard
          label="Pending Fees"
          value={loading ? "—" : `₹${pendingFees.toLocaleString("en-IN")}`}
          subtitle={`${payments.length} completed payment receipts`}
          icon={CreditCard}
          badgeText={pendingFees === 0 ? "Cleared" : "Due"}
          badgeTone={pendingFees === 0 ? "success" : "warning"}
        />
        <StatCard
          label="Library Books"
          value={loading ? "—" : data?.libraryIssues?.filter((b) => b.status === "issued").length ?? 0}
          subtitle="Currently issued books"
          icon={BookMarked}
          badgeText="Library"
          badgeTone="info"
        />
      </section>

      {/* Attendance by Subject + Timetable */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Subject-wise Attendance" subtitle="Minimum 75% required" icon={CalendarCheck2} />
          <CardContent className="space-y-3">
            {att.bySubject?.length > 0 ? (
              att.bySubject.map((sub) => {
                const pct =
                  sub.totalClasses > 0
                    ? Math.round((sub.attendedClasses / sub.totalClasses) * 100)
                    : 100;
                return (
                  <div key={sub.subjectId} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {sub.subjectCode} — {sub.subjectName}
                      </span>
                      <span className="font-semibold">
                        {pct}% ({sub.attendedClasses}/{sub.totalClasses})
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full ${pct >= 75 ? "bg-emerald-500" : "bg-rose-500"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-slate-500">No attendance marked yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Weekly Timetable" subtitle={st?.semesterName} icon={Calendar} />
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
                      {slot.subjectCode} — {slot.subjectName} ({slot.facultyName})
                    </p>
                  </div>
                  <StatusBadge tone="navy">{slot.roomNumber || "TBA"}</StatusBadge>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500">Timetable slots not published yet.</p>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Exams & Results */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Examination Schedule" icon={ClipboardList} />
          <CardContent className="space-y-2">
            {data?.examinations?.length > 0 ? (
              data.examinations.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs dark:border-slate-800"
                >
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {ex.name} ({ex.subjectCode})
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {ex.examDate} • {ex.startTime}–{ex.endTime} • Room {ex.roomNumber || "TBA"}
                    </p>
                  </div>
                  <StatusBadge tone="info">{ex.examType}</StatusBadge>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500">No upcoming examinations scheduled.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Published Results & Marks" icon={Award} />
          <CardContent className="space-y-2">
            {acad.results?.length > 0 ? (
              acad.results.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs dark:border-slate-800"
                >
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {r.subjectCode} — {r.subjectName}
                    </p>
                    <p className="text-[11px] text-slate-500">{r.examName}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">
                      {r.marksObtained}/{r.maxMarks}
                    </span>
                    <StatusBadge tone={r.grade === "F" ? "danger" : "success"}>
                      {r.grade}
                    </StatusBadge>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500">No exam marks entered yet.</p>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Assignments, Study Materials & Fees Receipts */}
      <section className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Assignments" icon={FileText} />
          <CardContent className="space-y-2.5">
            {data?.assignments?.length > 0 ? (
              data.assignments.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-slate-100 p-3 text-xs dark:border-slate-800"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-slate-900 dark:text-white">{a.title}</p>
                    <StatusBadge tone={a.submissionId ? "success" : "warning"}>
                      {a.submissionId ? (a.score !== null ? `${a.score}/${a.maxScore}` : "Submitted") : "Pending"}
                    </StatusBadge>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {a.subjectCode} • Due {new Date(a.dueDate).toLocaleDateString()}
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-2"
                    onClick={() => setSubmitTarget(a)}
                  >
                    {a.submissionId ? "Update Submission" : "Submit Assignment"}
                  </Button>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500">No assignments posted.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Fees & Payment Receipts" icon={CreditCard} />
          <CardContent className="space-y-2.5">
            {payments.length > 0 ? (
              payments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-2.5 text-xs dark:border-slate-800"
                >
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{p.feeTitle}</p>
                    <p className="text-[11px] text-slate-500">
                      {p.receiptNumber} • ₹{Number(p.amountPaid).toLocaleString("en-IN")}
                    </p>
                  </div>
                  <a
                    href={getReceiptDownloadUrl(p.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3 w-3" /> PDF
                  </a>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500">No payment receipts yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Campus Notices & Materials" icon={Megaphone} />
          <CardContent className="space-y-2.5">
            {data?.notices?.map((n) => (
              <div
                key={n.id}
                className="rounded-xl border border-slate-100 p-2.5 text-xs dark:border-slate-800"
              >
                <p className="font-semibold text-slate-900 dark:text-white">{n.title}</p>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">{n.content}</p>
              </div>
            ))}
            {data?.studyMaterials?.map((m) => (
              <div
                key={`mat-${m.id}`}
                className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/40"
              >
                <span className="truncate font-medium">{m.title}</span>
                <StatusBadge tone="info">{m.fileType}</StatusBadge>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>

      <Modal
        open={Boolean(submitTarget)}
        onClose={() => setSubmitTarget(null)}
        title={`Submit Assignment: ${submitTarget?.title || ""}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setSubmitTarget(null)}>Cancel</Button>
            <Button variant="primary" loading={submitting} onClick={handleSubmitAssignment}>
              Submit Work
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmitAssignment} className="space-y-3">
          <FormTextarea
            id="sub-text"
            label="Submission Summary / Answer"
            required
            value={subText}
            onChange={(e) => setSubText(e.target.value)}
          />
          <FormInput
            id="sub-url"
            label="Attachment / GitHub / Drive Link (Optional)"
            placeholder="https://..."
            value={subUrl}
            onChange={(e) => setSubUrl(e.target.value)}
          />
        </form>
      </Modal>
    </div>
  );
}
