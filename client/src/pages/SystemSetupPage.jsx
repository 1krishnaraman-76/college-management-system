import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Database,
  RefreshCw,
  Server,
  Shield,
  ShieldCheck,
  Table2,
  XCircle,
} from "lucide-react";
import { fetchDatabaseStatus, fetchHealthStatus } from "../services/healthService";
import StatusBadge from "../components/ui/StatusBadge";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Alert from "../components/ui/Alert";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import DataTable from "../components/ui/DataTable";

/**
 * Live backend + MySQL diagnostics and schema inspector page.
 */
export default function SystemSetupPage() {
  const [health, setHealth] = useState(null);
  const [dbStatus, setDbStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const checkBackend = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [healthRes, dbRes] = await Promise.all([
        fetchHealthStatus(),
        fetchDatabaseStatus(),
      ]);
      setHealth(healthRes);
      setDbStatus(dbRes?.data || null);
    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.message ||
        "Unable to reach Express backend.";
      setError(message);
      setHealth(null);
      setDbStatus(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkBackend();
  }, [checkBackend]);

  const isHealthy = health?.success && health?.data?.status === "healthy";
  const dbConn = dbStatus?.connection || health?.data?.database;
  const isDbConnected = dbConn?.status === "connected";

  const tableColumns = [
    {
      key: "tableName",
      label: "Table Name",
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-blue-950 dark:text-blue-300">
          {row.tableName}
        </span>
      ),
    },
    { key: "engine", label: "Engine", sortable: true },
    {
      key: "estimatedRows",
      label: "Est. Rows",
      sortable: true,
      render: (row) => <span>{row.estimatedRows ?? 0}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Health & Database"
        subtitle="Live connectivity diagnostics for Express REST API and MySQL database pool."
        badge={
          loading
            ? "Checking..."
            : isHealthy && isDbConnected
            ? "API & MySQL Connected"
            : isHealthy
            ? "API Connected • MySQL Offline"
            : "API Offline"
        }
        badgeTone={
          isHealthy && isDbConnected
            ? "success"
            : isHealthy
            ? "warning"
            : error
            ? "danger"
            : "neutral"
        }
        actions={
          <Button
            variant="primary"
            icon={RefreshCw}
            loading={loading}
            onClick={checkBackend}
          >
            Re-test Connections
          </Button>
        }
      />

      {error && (
        <Alert tone="error" title="Backend Connection Failed">
          {error} Ensure the Express server is running on port 5000.
        </Alert>
      )}

      {isHealthy && !isDbConnected && (
        <Alert tone="warning" title="MySQL Connection Pending Setup">
          Express is online, but MySQL returned:{" "}
          <code>{dbConn?.error || "Not connected"}</code>. Set your MySQL credentials
          in <code>server/.env</code>, ensure MySQL Server is running, then run{" "}
          <code>npm.cmd run db:migrate</code> and <code>npm.cmd run db:seed</code>{" "}
          inside <code>server/</code>.
        </Alert>
      )}

      {/* Diagnostics Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-950/10 text-blue-950 dark:bg-blue-500/15 dark:text-blue-300">
              <Server className="h-5 w-5" />
            </div>
            {isHealthy ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            ) : (
              <XCircle className="h-5 w-5 text-rose-500" />
            )}
          </div>
          <h2 className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">
            Express REST API
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {isHealthy
              ? health.message
              : error || "Waiting for health check response..."}
          </p>
          <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400">Environment</span>
              <span className="font-medium">{health?.data?.environment || "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Node Runtime</span>
              <span className="font-medium">{health?.data?.nodeVersion || "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Server Uptime</span>
              <span className="font-medium">
                {health?.data?.uptimeSeconds !== undefined
                  ? `${health.data.uptimeSeconds}s`
                  : "—"}
              </span>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-950/10 text-blue-950 dark:bg-blue-500/15 dark:text-blue-300">
              <Database className="h-5 w-5" />
            </div>
            <StatusBadge tone={isDbConnected ? "success" : "warning"}>
              {isDbConnected ? "Connected" : "Disconnected"}
            </StatusBadge>
          </div>
          <h2 className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">
            MySQL Database Pool
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {isDbConnected
              ? `Schema "${dbConn.database}" active with ${dbStatus?.tableCount ?? 0} tables`
              : dbConn?.error || "MySQL connection not verified yet."}
          </p>
          <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400">Host</span>
              <span className="font-mono font-medium">{dbConn?.host || "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">MySQL Version</span>
              <span className="font-medium">{dbConn?.version || "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Query Latency</span>
              <span className="font-medium">
                {dbConn?.latencyMs !== undefined ? `${dbConn.latencyMs} ms` : "—"}
              </span>
            </div>
          </div>
        </Card>

        <Card className="p-5 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-950/10 text-blue-950 dark:bg-blue-500/15 dark:text-blue-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <StatusBadge tone="navy">Enabled</StatusBadge>
          </div>
          <h2 className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">
            Security & Seed Baseline
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Parameterized queries, Helmet headers, CORS & rate limiting active.
          </p>
          <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
            <li className="flex justify-between">
              <span className="text-slate-400">Seeded RBAC Roles</span>
              <span className="font-medium">{dbStatus?.roles?.length ?? 0} / 10</span>
            </li>
            <li className="flex justify-between">
              <span className="text-slate-400">Seeded Permissions</span>
              <span className="font-medium">{dbStatus?.permissionsCount ?? 0}</span>
            </li>
            <li className="flex justify-between">
              <span className="text-slate-400">SQL Injection Guard</span>
              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                Parameterized
              </span>
            </li>
          </ul>
        </Card>
      </section>

      {/* Live Seeded Roles from MySQL */}
      {isDbConnected && dbStatus?.roles?.length > 0 && (
        <Card>
          <CardHeader
            title={`Seeded RBAC Roles in MySQL (${dbStatus.roles.length})`}
            subtitle="Live rows queried directly from the roles table"
            icon={Shield}
          />
          <CardContent className="flex flex-wrap gap-2">
            {dbStatus.roles.map((role) => (
              <StatusBadge key={role.id} tone="navy">
                {role.name}
              </StatusBadge>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Live Migrated MySQL Tables */}
      {isDbConnected && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Table2 className="h-4 w-4 text-blue-950 dark:text-blue-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Migrated MySQL Tables ({dbStatus?.tableCount ?? 0})
            </h2>
          </div>
          <DataTable
            columns={tableColumns}
            data={dbStatus?.tables || []}
            rowKey="tableName"
            pageSize={8}
            searchPlaceholder="Search MySQL tables..."
            emptyTitle="No tables migrated yet"
            emptyDescription="Run npm.cmd run db:migrate inside server/ to create all 32 ERP tables."
          />
        </div>
      )}

      {/* Raw JSON Payload */}
      <Card>
        <CardHeader
          title="Live JSON Response (GET /api/v1/health)"
          subtitle="Real-time payload returned by Express"
          icon={Activity}
        />
        <CardContent>
          <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 text-xs leading-relaxed text-emerald-300">
            {JSON.stringify(health, null, 2)}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}
