import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { DEMO_ROLE_DIRECTORY } from "../config/navigation";
import {
  changePasswordRequest,
  createUserRequest,
  fetchRoleDashboardSummary,
} from "../services/authService";
import Alert from "../components/ui/Alert";
import Button from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import DataTable from "../components/ui/DataTable";
import { FormInput, FormSelect } from "../components/ui/FormField";
import Modal from "../components/ui/Modal";
import PageHeader from "../components/ui/PageHeader";
import StatCard from "../components/ui/StatCard";
import StatusBadge from "../components/ui/StatusBadge";

/**
 * Dynamic Role Dashboard (Phase 5) showing live MySQL session permissions,
 * personal audit logs, password management, and Admin-only user creation.
 */
export default function RoleDashboardPage() {
  const { roleSlug } = useParams();
  const { user, hasRole, hasPermission } = useAuth();

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  // Admin Create User modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    roleSlug: "student",
  });
  const [createErrors, setCreateErrors] = useState({});
  const [createApiError, setCreateApiError] = useState("");
  const [creating, setCreating] = useState(false);

  // Change Password modal state
  const [pwdOpen, setPwdOpen] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: "", newPassword: "" });
  const [pwdError, setPwdError] = useState("");
  const [updatingPwd, setUpdatingPwd] = useState(false);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchRoleDashboardSummary();
      setSummary(res?.data || null);
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Failed to load dashboard data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const activeRoleSlug = roleSlug || user?.primaryRole?.slug || "student";
  const roleInfo =
    DEMO_ROLE_DIRECTORY.find((r) => r.slug === activeRoleSlug) || {
      label: user?.primaryRole?.name || "Workspace User",
      scope: "Authenticated College ERP Portal",
    };

  const canManageUsers =
    hasRole("super_admin", "college_admin") && hasPermission("users.manage");

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreateApiError("");
    setCreateErrors({});

    const nextErrors = {};
    if (!createForm.firstName.trim()) nextErrors.firstName = "First name is required.";
    if (!createForm.lastName.trim()) nextErrors.lastName = "Last name is required.";
    if (!createForm.email.trim()) nextErrors.email = "Email is required.";
    if (createForm.password.length < 8) {
      nextErrors.password = "Minimum 8 chars with upper, lower, and a number.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setCreateErrors(nextErrors);
      return;
    }

    setCreating(true);
    try {
      const res = await createUserRequest({
        ...createForm,
        firstName: createForm.firstName.trim(),
        lastName: createForm.lastName.trim(),
        email: createForm.email.trim(),
      });
      setBanner(
        `Created user ${res?.data?.user?.email} (${res?.data?.user?.primaryRole?.name})`
      );
      setCreateOpen(false);
      setCreateForm({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        password: "",
        roleSlug: "student",
      });
      loadSummary();
    } catch (err) {
      const serverErrors = err.response?.data?.errors;
      if (Array.isArray(serverErrors)) {
        const mapped = {};
        for (const item of serverErrors) mapped[item.field] = item.message;
        setCreateErrors(mapped);
      }
      setCreateApiError(err.response?.data?.message || "Failed to create user.");
    } finally {
      setCreating(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdError("");
    if (!pwdForm.currentPassword || !pwdForm.newPassword) {
      setPwdError("Both current and new password are required.");
      return;
    }

    setUpdatingPwd(true);
    try {
      await changePasswordRequest(pwdForm);
      setBanner("Password updated successfully.");
      setPwdOpen(false);
      setPwdForm({ currentPassword: "", newPassword: "" });
      loadSummary();
    } catch (err) {
      const firstFieldErr = err.response?.data?.errors?.[0]?.message;
      setPwdError(firstFieldErr || err.response?.data?.message || "Update failed.");
    } finally {
      setUpdatingPwd(false);
    }
  };

  const auditColumns = [
    {
      key: "action",
      label: "Security Event",
      sortable: true,
      render: (row) => <StatusBadge tone="navy">{row.action}</StatusBadge>,
    },
    { key: "entityType", label: "Target", sortable: true },
    {
      key: "ipAddress",
      label: "IP Address",
      render: (row) => <span className="font-mono text-xs">{row.ipAddress || "—"}</span>,
    },
    {
      key: "createdAt",
      label: "Timestamp",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-slate-500">
          {row.createdAt ? new Date(row.createdAt).toLocaleString() : "—"}
        </span>
      ),
    },
  ];

  const stats = summary?.stats || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${roleInfo.label} Portal`}
        subtitle={`Signed in as ${user?.fullName} (${user?.email}) — ${roleInfo.scope}`}
        badge={`RBAC • ${user?.primaryRole?.name || "Authenticated"}`}
        badgeTone="success"
        actions={
          <>
            <Button
              variant="outline"
              icon={RefreshCw}
              loading={loading}
              onClick={loadSummary}
            >
              Refresh Session
            </Button>
            <Button
              variant="outline"
              icon={KeyRound}
              onClick={() => setPwdOpen(true)}
            >
              Change Password
            </Button>
            {canManageUsers && (
              <Button
                variant="primary"
                icon={UserPlus}
                onClick={() => setCreateOpen(true)}
              >
                Create User
              </Button>
            )}
          </>
        }
      />

      {banner && (
        <Alert tone="success" title="Action Completed">
          {banner}
        </Alert>
      )}

      {error && (
        <Alert tone="error" title="Session Error">
          {error}
        </Alert>
      )}

      {/* KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active Role"
          value={user?.primaryRole?.name || "—"}
          subtitle={user?.roles?.join(", ") || "No role assigned"}
          icon={Shield}
          badgeText="Verified"
          badgeTone="success"
        />
        <StatCard
          label="Granted Permissions"
          value={stats.grantedPermissionsCount ?? user?.permissions?.length ?? 0}
          subtitle={`Out of ${stats.totalSystemPermissions ?? 16} system permissions`}
          icon={Lock}
          badgeText="MySQL RBAC"
          badgeTone="navy"
        />
        <StatCard
          label="Institution Roles"
          value={stats.totalSystemRoles ?? 10}
          subtitle="Separated dashboards & API guards"
          icon={Users}
          badgeText="RBAC Active"
          badgeTone="info"
        />
        <StatCard
          label="Your Audit Events"
          value={summary?.recentActivity?.length ?? 0}
          subtitle="Recent security logs recorded in MySQL"
          icon={Activity}
          badgeText="Live Logs"
          badgeTone="warning"
        />
      </section>

      {/* Permissions + Role Scope */}
      <section className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Granted Permissions"
            subtitle="Loaded directly from MySQL role_permissions"
            icon={ShieldCheck}
          />
          <CardContent>
            {user?.permissions?.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {user.permissions.map((perm) => (
                  <StatusBadge key={perm} tone="navy">
                    {perm}
                  </StatusBadge>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                This portal uses self-service role scoping (no administrative write
                permissions). Admin-only endpoints automatically return 403 Forbidden.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader
            title="Security & RBAC Verification"
            subtitle="What is active on this session right now"
            icon={CheckCircle2}
          />
          <CardContent className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-slate-800/60">
              <span>JWT Storage</span>
              <StatusBadge tone="success">HTTP-only Cookie</StatusBadge>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-slate-800/60">
              <span>Password Hashing</span>
              <StatusBadge tone="success">bcryptjs (salted)</StatusBadge>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-slate-800/60">
              <span>Admin User Provisioning</span>
              <StatusBadge tone={canManageUsers ? "success" : "warning"}>
                {canManageUsers ? "Authorized (Admin)" : "Blocked (403 for non-admin)"}
              </StatusBadge>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Personal Audit Log Table */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          Your Recent Audit Activity (MySQL `audit_logs`)
        </h2>
        <DataTable
          columns={auditColumns}
          data={summary?.recentActivity || []}
          rowKey="id"
          pageSize={5}
          searchPlaceholder="Filter your security events..."
          emptyTitle="No audit events yet"
          emptyDescription="Sign-ins, password changes, and admin actions appear here."
        />
      </div>

      {/* Admin Create User Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create ERP User Account"
        subtitle="Creates a user + role assignment inside a MySQL transaction (POST /api/v1/auth/users)."
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              icon={Plus}
              loading={creating}
              onClick={handleCreateUser}
            >
              Create Account
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateUser} className="space-y-3.5">
          {createApiError && (
            <Alert tone="error" title="Unable to Create User">
              {createApiError}
            </Alert>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput
              id="cu-first"
              label="First Name"
              required
              value={createForm.firstName}
              onChange={(e) =>
                setCreateForm((p) => ({ ...p, firstName: e.target.value }))
              }
              error={createErrors.firstName}
            />
            <FormInput
              id="cu-last"
              label="Last Name"
              required
              value={createForm.lastName}
              onChange={(e) =>
                setCreateForm((p) => ({ ...p, lastName: e.target.value }))
              }
              error={createErrors.lastName}
            />
          </div>
          <FormInput
            id="cu-email"
            type="email"
            label="Email"
            required
            value={createForm.email}
            onChange={(e) => setCreateForm((p) => ({ ...p, email: e.target.value }))}
            error={createErrors.email}
          />
          <FormSelect
            id="cu-role"
            label="Assign Role"
            required
            value={createForm.roleSlug}
            onChange={(e) => setCreateForm((p) => ({ ...p, roleSlug: e.target.value }))}
            options={DEMO_ROLE_DIRECTORY.map((r) => ({ value: r.slug, label: r.label }))}
          />
          <FormInput
            id="cu-password"
            type="password"
            label="Temporary Password"
            required
            hint="Min 8 chars, must include uppercase, lowercase, and a number."
            value={createForm.password}
            onChange={(e) =>
              setCreateForm((p) => ({ ...p, password: e.target.value }))
            }
            error={createErrors.password}
          />
        </form>
      </Modal>

      {/* Change Password Modal */}
      <Modal
        open={pwdOpen}
        onClose={() => setPwdOpen(false)}
        title="Change Password"
        subtitle="Verified against bcryptjs hash on the backend."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setPwdOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={updatingPwd}
              onClick={handleChangePassword}
            >
              Update Password
            </Button>
          </>
        }
      >
        <form onSubmit={handleChangePassword} className="space-y-3.5">
          {pwdError && (
            <Alert tone="error" title="Password Update Failed">
              {pwdError}
            </Alert>
          )}
          <FormInput
            id="cp-current"
            type="password"
            label="Current Password"
            required
            value={pwdForm.currentPassword}
            onChange={(e) =>
              setPwdForm((p) => ({ ...p, currentPassword: e.target.value }))
            }
          />
          <FormInput
            id="cp-new"
            type="password"
            label="New Password"
            required
            hint="Min 8 chars, uppercase, lowercase, and a number."
            value={pwdForm.newPassword}
            onChange={(e) =>
              setPwdForm((p) => ({ ...p, newPassword: e.target.value }))
            }
          />
        </form>
      </Modal>
    </div>
  );
}
