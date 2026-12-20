import { useCallback, useEffect, useState } from "react";
import { CreditCard, Download, Plus, Receipt, RefreshCw } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { fetchAcademicYears } from "../../services/adminService";
import {
  createFee,
  fetchFees,
  fetchPayments,
  fetchStudents,
  getReceiptDownloadUrl,
  recordPayment,
} from "../../services/erpService";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import DataTable from "../../components/ui/DataTable";
import { FormInput, FormSelect } from "../../components/ui/FormField";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import StatCard from "../../components/ui/StatCard";
import StatusBadge from "../../components/ui/StatusBadge";

/**
 * Fees & Payment Management Page (Phase 11 — Accountant & Admin Portal).
 */
export default function FeesPaymentsPage() {
  const { hasRole } = useAuth();
  const canWrite = hasRole("super_admin", "college_admin", "accountant");

  const [tab, setTab] = useState("fees");
  const [fees, setFees] = useState([]);
  const [payments, setPayments] = useState([]);
  const [students, setStudents] = useState([]);
  const [years, setYears] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  // Create Fee modal
  const [feeOpen, setFeeOpen] = useState(false);
  const [feeForm, setFeeForm] = useState({
    studentId: "",
    academicYearId: "",
    semesterId: "",
    feeTitle: "Semester Tuition Fee",
    amountDue: "45000",
    dueDate: new Date().toISOString().slice(0, 10),
  });

  // Record Payment modal
  const [payTarget, setPayTarget] = useState(null);
  const [payForm, setPayForm] = useState({
    amountPaid: "",
    paymentMethod: "upi",
    transactionReference: "",
  });

  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [fRes, pRes, yRes] = await Promise.all([
        fetchFees({ limit: 100 }),
        fetchPayments(),
        fetchAcademicYears(),
      ]);
      setFees(fRes?.data?.items || []);
      setPayments(pRes?.data?.items || []);
      setYears(yRes?.data?.items || []);
      if (canWrite) {
        const sRes = await fetchStudents({ limit: 100 });
        setStudents(sRes?.data?.items || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load fees & payments.");
    } finally {
      setLoading(false);
    }
  }, [canWrite]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateFee = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const st = students.find((s) => String(s.id) === String(feeForm.studentId));
      await createFee({
        studentId: Number(feeForm.studentId),
        academicYearId: Number(feeForm.academicYearId),
        semesterId: Number(feeForm.semesterId || st?.currentSemesterId),
        feeTitle: feeForm.feeTitle.trim(),
        amountDue: Number(feeForm.amountDue),
        dueDate: feeForm.dueDate,
      });
      setBanner("Fee invoice created.");
      setFeeOpen(false);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create fee.");
    } finally {
      setSaving(false);
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!payTarget) return;
    setSaving(true);
    setError("");
    try {
      await recordPayment({
        feeId: payTarget.id,
        amountPaid: Number(payForm.amountPaid),
        paymentMethod: payForm.paymentMethod,
        transactionReference: payForm.transactionReference.trim() || null,
      });
      setBanner(`Payment recorded for ${payTarget.studentName}.`);
      setPayTarget(null);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Payment failed.");
    } finally {
      setSaving(false);
    }
  };

  const totalDue = fees.reduce((s, f) => s + Number(f.amountDue || 0), 0);
  const totalCollected = fees.reduce((s, f) => s + Number(f.amountPaid || 0), 0);

  const feeColumns = [
    { key: "rollNumber", label: "Roll No", sortable: true },
    { key: "studentName", label: "Student", sortable: true },
    { key: "feeTitle", label: "Fee Title", sortable: true },
    {
      key: "amountDue",
      label: "Billed / Paid",
      render: (r) =>
        `₹${Number(r.amountDue).toLocaleString("en-IN")} / ₹${Number(
          r.amountPaid || 0
        ).toLocaleString("en-IN")}`,
    },
    { key: "dueDate", label: "Due Date", sortable: true },
    {
      key: "status",
      label: "Status",
      render: (r) => (
        <StatusBadge
          tone={r.status === "paid" ? "success" : r.status === "partial" ? "info" : "warning"}
        >
          {r.status}
        </StatusBadge>
      ),
    },
    ...(canWrite
      ? [
          {
            key: "actions",
            label: "Actions",
            render: (r) =>
              r.status !== "paid" ? (
                <Button
                  size="sm"
                  variant="primary"
                  icon={CreditCard}
                  onClick={() => {
                    const remaining = Math.max(0, Number(r.amountDue) - Number(r.amountPaid || 0));
                    setPayTarget(r);
                    setPayForm({
                      amountPaid: String(remaining),
                      paymentMethod: "upi",
                      transactionReference: "",
                    });
                  }}
                >
                  Collect
                </Button>
              ) : (
                <StatusBadge tone="success">Settled</StatusBadge>
              ),
          },
        ]
      : []),
  ];

  const paymentColumns = [
    {
      key: "receiptNumber",
      label: "Receipt #",
      render: (r) => <StatusBadge tone="navy">{r.receiptNumber}</StatusBadge>,
    },
    { key: "studentName", label: "Student", sortable: true },
    { key: "feeTitle", label: "Fee", sortable: true },
    {
      key: "amountPaid",
      label: "Amount",
      render: (r) => `₹${Number(r.amountPaid).toLocaleString("en-IN")}`,
    },
    { key: "paymentMethod", label: "Method", render: (r) => r.paymentMethod.toUpperCase() },
    {
      key: "actions",
      label: "PDF Receipt",
      render: (r) => (
        <a
          href={getReceiptDownloadUrl(r.id)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          <Download className="h-3.5 w-3.5" /> Receipt
        </a>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fees & Payment Management"
        subtitle="Manage student fee invoices, record payments, and generate official PDF receipts."
        badge="Accountant Portal"
        badgeTone="navy"
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} loading={loading} onClick={loadData}>
              Refresh
            </Button>
            {canWrite && (
              <Button
                variant="primary"
                icon={Plus}
                onClick={() => {
                  const currYr = years.find((y) => y.isCurrent) || years[0];
                  const firstStudent = students[0];
                  setFeeForm((p) => ({
                    ...p,
                    studentId: firstStudent ? String(firstStudent.id) : "",
                    semesterId: firstStudent ? String(firstStudent.currentSemesterId) : "",
                    academicYearId: currYr ? String(currYr.id) : "",
                  }));
                  setFeeOpen(true);
                }}
              >
                Create Fee Bill
              </Button>
            )}
          </>
        }
      />

      {banner && <Alert tone="success" title="Success">{banner}</Alert>}
      {error && <Alert tone="error" title="Error">{error}</Alert>}

      <section className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total Billed" value={`₹${totalDue.toLocaleString("en-IN")}`} icon={Receipt} badgeText={`${fees.length} Bills`} badgeTone="navy" />
        <StatCard label="Total Collected" value={`₹${totalCollected.toLocaleString("en-IN")}`} icon={CreditCard} badgeText={`${payments.length} Receipts`} badgeTone="success" />
        <StatCard label="Pending Balance" value={`₹${Math.max(0, totalDue - totalCollected).toLocaleString("en-IN")}`} icon={CreditCard} badgeText="Outstanding" badgeTone="warning" />
      </section>

      <div className="flex gap-2">
        <Button size="sm" variant={tab === "fees" ? "primary" : "outline"} onClick={() => setTab("fees")}>
          Fee Bills ({fees.length})
        </Button>
        <Button size="sm" variant={tab === "payments" ? "primary" : "outline"} onClick={() => setTab("payments")}>
          Payment History ({payments.length})
        </Button>
      </div>

      {tab === "fees" ? (
        <DataTable columns={feeColumns} data={fees} rowKey="id" loading={loading} />
      ) : (
        <DataTable columns={paymentColumns} data={payments} rowKey="id" loading={loading} />
      )}

      {/* Create Fee Modal */}
      <Modal
        open={feeOpen}
        onClose={() => setFeeOpen(false)}
        title="Create Student Fee Bill"
        footer={
          <>
            <Button variant="outline" onClick={() => setFeeOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={saving} onClick={handleCreateFee}>Create Fee</Button>
          </>
        }
      >
        <form onSubmit={handleCreateFee} className="space-y-3">
          <FormSelect
            id="fee-st"
            label="Student"
            required
            value={feeForm.studentId}
            onChange={(e) => {
              const st = students.find((s) => String(s.id) === e.target.value);
              setFeeForm((p) => ({
                ...p,
                studentId: e.target.value,
                semesterId: st ? String(st.currentSemesterId) : p.semesterId,
              }));
            }}
            options={students.map((s) => ({
              value: String(s.id),
              label: `${s.fullName} (${s.rollNumber})`,
            }))}
          />
          <FormInput id="fee-title" label="Fee Title" required value={feeForm.feeTitle} onChange={(e) => setFeeForm((p) => ({ ...p, feeTitle: e.target.value }))} />
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput id="fee-amt" type="number" label="Amount (INR)" required value={feeForm.amountDue} onChange={(e) => setFeeForm((p) => ({ ...p, amountDue: e.target.value }))} />
            <FormInput id="fee-due" type="date" label="Due Date" required value={feeForm.dueDate} onChange={(e) => setFeeForm((p) => ({ ...p, dueDate: e.target.value }))} />
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`Collect Payment — ${payTarget?.studentName || ""}`}
        subtitle={payTarget?.feeTitle}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setPayTarget(null)}>Cancel</Button>
            <Button variant="primary" loading={saving} onClick={handleRecordPayment}>Record Payment</Button>
          </>
        }
      >
        <form onSubmit={handleRecordPayment} className="space-y-3">
          <FormInput id="pay-amt" type="number" label="Amount Paid (INR)" required value={payForm.amountPaid} onChange={(e) => setPayForm((p) => ({ ...p, amountPaid: e.target.value }))} />
          <FormSelect id="pay-method" label="Payment Method" value={payForm.paymentMethod} onChange={(e) => setPayForm((p) => ({ ...p, paymentMethod: e.target.value }))} options={["upi", "card", "cash", "bank_transfer", "online_gateway"]} />
          <FormInput id="pay-ref" label="Transaction Reference (Optional)" placeholder="TXN123456" value={payForm.transactionReference} onChange={(e) => setPayForm((p) => ({ ...p, transactionReference: e.target.value }))} />
        </form>
      </Modal>
    </div>
  );
}
