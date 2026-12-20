import { useCallback, useEffect, useState } from "react";
import { Download, FileSpreadsheet, FileText, RefreshCw, ShieldAlert } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  fetchAuditLogs,
  fetchReportTypes,
  getReportDownloadUrl,
  previewReport,
} from "../../services/erpService";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import DataTable from "../../components/ui/DataTable";
import PageHeader from "../../components/ui/PageHeader";
import StatusBadge from "../../components/ui/StatusBadge";

/**
 * Reports & Analytics (PDF, Excel, CSV) + Security Audit Logs Viewer (Phases 12 & 13).
 */
export default function ReportsAuditPage() {
  const { hasRole } = useAuth();
  const canViewAudit = hasRole("super_admin", "college_admin", "principal");

  const [tab, setTab] = useState("reports");
  const [reportTypes, setReportTypes] = useState([]);
  const [selectedType, setSelectedType] = useState("students");
  const [reportData, setReportData] = useState({ title: "", rows: [] });
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReportsAndAudits = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const typesRes = await fetchReportTypes();
      const types = typesRes?.data?.items || [];
      setReportTypes(types);

      const previewRes = await previewReport(selectedType);
      setReportData(previewRes?.data || { title: "", rows: [] });

      if (canViewAudit) {
        const auditRes = await fetchAuditLogs({ limit: 50 });
        setAuditLogs(auditRes?.data?.items || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load reports.");
    } finally {
      setLoading(false);
    }
  }, [selectedType, canViewAudit]);

  useEffect(() => {
    loadReportsAndAudits();
  }, [loadReportsAndAudits]);

  const dynamicColumns =
    reportData.rows?.length > 0
      ? Object.keys(reportData.rows[0]).map((key) => ({
          key,
          label: key,
          sortable: true,
        }))
      : [{ key: "empty", label: "Status" }];

  const auditColumns = [
    { key: "action", label: "Action", render: (r) => <StatusBadge tone="navy">{r.action}</StatusBadge> },
    { key: "entityType", label: "Entity", sortable: true },
    { key: "entityId", label: "Entity ID" },
    { key: "userId", label: "User ID" },
    { key: "ipAddress", label: "IP Address" },
    {
      key: "createdAt",
      label: "Timestamp",
      render: (r) => (r.createdAt ? new Date(r.createdAt).toLocaleString() : "—"),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports, Exports & Security Audit"
        subtitle="Preview live MySQL reports, download PDF/Excel/CSV files, and inspect security audit trails."
        badge="Analytics & Security"
        badgeTone="navy"
        actions={
          <Button variant="outline" icon={RefreshCw} loading={loading} onClick={loadReportsAndAudits}>
            Refresh
          </Button>
        }
      />

      {error && <Alert tone="error" title="Error">{error}</Alert>}

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={tab === "reports" ? "primary" : "outline"} icon={FileSpreadsheet} onClick={() => setTab("reports")}>
          Reports &amp; Exports ({reportTypes.length || 11})
        </Button>
        {canViewAudit && (
          <Button size="sm" variant={tab === "audit" ? "primary" : "outline"} icon={ShieldAlert} onClick={() => setTab("audit")}>
            Security Audit Logs ({auditLogs.length})
          </Button>
        )}
      </div>

      {tab === "reports" && (
        <div className="space-y-6">
          <Card>
            <CardHeader
              title={reportData.title || "Select Report"}
              subtitle="Export live database rows directly to PDF, Excel (.xlsx), or CSV"
              action={
                <div className="flex flex-wrap gap-2">
                  <a
                    href={getReportDownloadUrl(selectedType, "pdf")}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-blue-950 px-3 text-xs font-medium text-white hover:bg-blue-900 dark:bg-blue-600"
                  >
                    <FileText className="h-3.5 w-3.5" /> PDF
                  </a>
                  <a
                    href={getReportDownloadUrl(selectedType, "xlsx")}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" /> Excel (.xlsx)
                  </a>
                  <a
                    href={getReportDownloadUrl(selectedType, "csv")}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" /> CSV
                  </a>
                </div>
              }
            />
            <CardContent className="flex flex-wrap gap-2">
              {reportTypes.map((rt) => (
                <button
                  key={rt.key}
                  type="button"
                  onClick={() => setSelectedType(rt.key)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    selectedType === rt.key
                      ? "border-blue-950 bg-blue-950 text-white dark:border-blue-500 dark:bg-blue-600"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-white dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300"
                  }`}
                >
                  {rt.title}
                </button>
              ))}
            </CardContent>
          </Card>

          <DataTable
            columns={dynamicColumns}
            data={reportData.rows || []}
            rowKey={dynamicColumns[0]?.key || "id"}
            loading={loading}
            pageSize={10}
            emptyTitle="No rows in this report yet"
            emptyDescription="Seed demo data or add records in the module to populate this report."
          />
        </div>
      )}

      {tab === "audit" && canViewAudit && (
        <DataTable columns={auditColumns} data={auditLogs} rowKey="id" loading={loading} pageSize={12} />
      )}
    </div>
  );
}
