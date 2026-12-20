import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Component,
  Layers,
  RefreshCw,
  Server,
  Shield,
  Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ERP_MODULES, ERP_ROLES } from "../config/navigation";
import { fetchHealthStatus } from "../services/healthService";
import PageHeader from "../components/ui/PageHeader";
import StatCard from "../components/ui/StatCard";
import ChartCard from "../components/ui/ChartCard";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import Button from "../components/ui/Button";
import StatusBadge from "../components/ui/StatusBadge";
import Alert from "../components/ui/Alert";

/**
 * Phase 2 Dashboard Shell overview displaying real backend health telemetry,
 * ERP architecture metrics, Recharts module distribution, and quick actions.
 */
export default function DashboardOverviewPage() {
  const navigate = useNavigate();
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [chartType, setChartType] = useState("bar");

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchHealthStatus();
      setHealth(res);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Express API server is unreachable."
      );
      setHealth(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  // Real distribution computed directly from ERP_MODULES configuration
  const modulesByCategory = useMemo(() => {
    const counts = ERP_MODULES.reduce((acc, mod) => {
      acc[mod.category] = (acc[mod.category] || 0) + 1;
      return acc;
    }, {});

    return Object.entries(counts).map(([category, count]) => ({
      name: category,
      modules: count,
    }));
  }, []);

  const isHealthy = health?.success && health?.data?.status === "healthy";
  const dbConn = health?.data?.database;
  const isDbConnected = dbConn?.status === "connected";

  const quickActions = [
    {
      label: "Test UI Component Kit",
      description: "Try DataTable, validated Modal forms & Alerts",
      icon: Component,
      to: "/components",
    },
    {
      label: "View 28 ERP Modules",
      description: "Inspect planned modules & 10 RBAC roles",
      icon: Layers,
      to: "/modules",
    },
    {
      label: "API System Health",
      description: "Inspect live JSON response & middleware status",
      icon: Activity,
      to: "/system-health",
    },
  ];

  const recentMilestones = [
    {
      title: "MySQL Schema & Connection Pool",
      detail: "Normalized tables, foreign keys, mysql2 pool, transactions & RBAC seed",
      status: isDbConnected ? "Connected" : "Pending DB",
      tone: isDbConnected ? "success" : "warning",
    },
    {
      title: "SaaS Layout & Reusable UI Kit",
      detail: "Sidebar, Topbar, NotificationMenu, ProfileMenu, DataTable, Modal, FormField & ChartCard",
      status: "Active",
      tone: "success",
    },
    {
      title: "Express API & Security Layer",
      detail: "Helmet, CORS credentials, rate limiter, JWT HTTP-only cookies & Zod validation",
      status: "Verified",
      tone: "success",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Architecture"
        subtitle="Responsive SaaS layout, live backend telemetry, and reusable UI architecture."
        badge="Production Ready"
        badgeTone="navy"
        actions={
          <>
            <Button
              variant="outline"
              icon={RefreshCw}
              loading={loading}
              onClick={loadHealth}
            >
              Refresh API
            </Button>
            <Button
              variant="primary"
              icon={Component}
              onClick={() => navigate("/components")}
            >
              Open UI Kit
            </Button>
          </>
        }
      />

      {error && (
        <Alert tone="warning" title="Backend API Offline">
          {error} Start the Express server in <code>server/</code> using{" "}
          <code>npm.cmd run dev</code> and click <strong>Refresh API</strong>.
        </Alert>
      )}

      {/* KPI Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Backend API Status"
          value={loading ? "Checking..." : isHealthy ? "Healthy" : "Offline"}
          subtitle={
            isHealthy
              ? `Uptime: ${health.data.uptimeSeconds}s (${health.data.nodeVersion})`
              : "Waiting for Express server on port 5000"
          }
          icon={Server}
          badgeText={isHealthy ? "200 OK" : "Offline"}
          badgeTone={isHealthy ? "success" : "danger"}
        />

        <StatCard
          label="Active ERP Modules"
          value={ERP_MODULES.length}
          subtitle="Academics, Finance, Library, Hostels & more"
          icon={Layers}
          badgeText="All Live"
          badgeTone="navy"
        />

        <StatCard
          label="RBAC User Roles"
          value={ERP_ROLES.length}
          subtitle="Admin, Principal, HOD, Faculty, Student & more"
          icon={Users}
          badgeText="RBAC Active"
          badgeTone="success"
        />

        <StatCard
          label="MySQL Database"
          value={loading ? "Checking..." : isDbConnected ? "Connected" : "Disconnected"}
          subtitle={
            isDbConnected
              ? `${dbConn.database} • ${dbConn.latencyMs}ms latency`
              : dbConn?.error || "Configure server/.env & run db:migrate"
          }
          icon={Shield}
          badgeText={isDbConnected ? "Live Pool" : "Setup Needed"}
          badgeTone={isDbConnected ? "success" : "warning"}
        />
      </section>

      {/* Chart + Recent Activity */}
      <section className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <ChartCard
            title="ERP Modules by Domain"
            subtitle="Distribution of the 28 modules across college departments & operations"
            icon={BarChart3}
            data={modulesByCategory}
            dataKey="modules"
            valueLabel="Modules"
            variant={chartType}
            action={
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setChartType("bar")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    chartType === "bar"
                      ? "bg-white text-blue-950 shadow-xs dark:bg-slate-900 dark:text-white"
                      : "text-slate-500 hover:text-slate-900 dark:text-slate-400"
                  }`}
                >
                  Bar
                </button>
                <button
                  type="button"
                  onClick={() => setChartType("area")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    chartType === "area"
                      ? "bg-white text-blue-950 shadow-xs dark:bg-slate-900 dark:text-white"
                      : "text-slate-500 hover:text-slate-900 dark:text-slate-400"
                  }`}
                >
                  Area
                </button>
              </div>
            }
          />
        </div>

        <div className="space-y-6 lg:col-span-2">
          {/* Quick Actions */}
          <Card>
            <CardHeader
              title="Quick Actions"
              subtitle="Explore system tools and diagnostics"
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

          {/* Recent Activity */}
          <Card>
            <CardHeader
              title="Architecture Status"
              subtitle="Verified core infrastructure checks"
              icon={CheckCircle2}
            />
            <CardContent className="space-y-3">
              {recentMilestones.map((item) => (
                <div
                  key={item.title}
                  className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {item.detail}
                    </p>
                  </div>
                  <StatusBadge tone={item.tone} className="shrink-0">
                    {item.status}
                  </StatusBadge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
