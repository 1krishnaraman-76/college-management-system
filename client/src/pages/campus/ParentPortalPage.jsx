import { useCallback, useEffect, useState } from "react";
import { Award, CalendarCheck2, CreditCard, Download, RefreshCw, Users } from "lucide-react";
import { fetchParentPortal, getReceiptDownloadUrl } from "../../services/erpService";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import PageHeader from "../../components/ui/PageHeader";
import StatCard from "../../components/ui/StatCard";
import StatusBadge from "../../components/ui/StatusBadge";

/**
 * Parent Portal (Phase 12) displaying ward attendance, SGPA/CGPA, fees, receipts, and notices.
 */
export default function ParentPortalPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchParentPortal();
      setData(res?.data || null);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load parent portal.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={data?.parent ? `Parent Portal — ${data.parent.fullName}` : "Parent Portal"}
        subtitle="Monitor your ward's attendance, exam results, fees, and campus notices."
        badge="Parent Access"
        badgeTone="navy"
        actions={
          <Button variant="outline" icon={RefreshCw} loading={loading} onClick={loadData}>
            Refresh
          </Button>
        }
      />

      {error && <Alert tone="error" title="Error">{error}</Alert>}

      {!loading && data && (!data.parentProfileFound || data.wards?.length === 0) && (
        <Alert tone="warning" title="No Ward Linked">
          No student record is linked to your parent profile yet. Run{" "}
          <code>npm.cmd run db:seed:demo</code> or link a student in Student Management.
        </Alert>
      )}

      {data?.wards?.map((ward) => {
        const st = ward.student;
        const pendingFee = (ward.finance?.fees || []).reduce(
          (s, f) => s + Math.max(0, Number(f.amountDue) - Number(f.amountPaid || 0)),
          0
        );
        return (
          <div key={st.id} className="space-y-4">
            <Card>
              <CardHeader
                title={`${st.fullName} (${st.rollNumber})`}
                subtitle={`${st.departmentName} • ${st.courseName} • ${st.semesterName}`}
                icon={Users}
              />
              <CardContent className="grid gap-4 sm:grid-cols-3">
                <StatCard
                  label="Attendance"
                  value={`${ward.attendance?.overallPercentage ?? 100}%`}
                  subtitle={`${ward.attendance?.attendedClasses ?? 0}/${ward.attendance?.totalClasses ?? 0} classes`}
                  icon={CalendarCheck2}
                  badgeTone={(ward.attendance?.overallPercentage ?? 100) >= 75 ? "success" : "danger"}
                  badgeText={(ward.attendance?.overallPercentage ?? 100) >= 75 ? "On Track" : "Low"}
                />
                <StatCard
                  label="CGPA"
                  value={ward.academics?.cgpa ?? "—"}
                  subtitle={`SGPA: ${ward.academics?.sgpa ?? "—"}`}
                  icon={Award}
                  badgeText="Academics"
                  badgeTone="navy"
                />
                <StatCard
                  label="Pending Fees"
                  value={`₹${pendingFee.toLocaleString("en-IN")}`}
                  subtitle={`${ward.finance?.payments?.length || 0} receipts available`}
                  icon={CreditCard}
                  badgeTone={pendingFee === 0 ? "success" : "warning"}
                  badgeText={pendingFee === 0 ? "Paid" : "Due"}
                />
              </CardContent>
            </Card>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader title="Recent Exam Results" />
                <CardContent className="space-y-2">
                  {ward.academics?.results?.map((r) => (
                    <div key={r.id} className="flex justify-between rounded-xl border border-slate-100 p-2.5 text-xs dark:border-slate-800">
                      <span>{r.subjectCode} — {r.examName}</span>
                      <StatusBadge tone="success">{r.marksObtained}/{r.maxMarks} ({r.grade})</StatusBadge>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader title="Fee Receipts" />
                <CardContent className="space-y-2">
                  {ward.finance?.payments?.map((p) => (
                    <div key={p.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-2.5 text-xs dark:border-slate-800">
                      <span>{p.receiptNumber} • ₹{Number(p.amountPaid).toLocaleString("en-IN")}</span>
                      <a
                        href={getReceiptDownloadUrl(p.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium dark:border-slate-700"
                      >
                        <Download className="h-3 w-3" /> PDF
                      </a>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>
        );
      })}
    </div>
  );
}
