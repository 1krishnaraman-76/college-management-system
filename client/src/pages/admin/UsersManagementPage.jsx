import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Shield, UserCheck, UserPlus, UserX } from "lucide-react";
import { DEMO_ROLE_DIRECTORY } from "../../config/navigation";
import { useAuth } from "../../context/AuthContext";
import {
  changeUserRole,
  fetchAdminUsers,
  toggleUserStatus,
} from "../../services/adminService";
import { createUserRequest } from "../../services/authService";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import DataTable from "../../components/ui/DataTable";
import { FormInput, FormSelect } from "../../components/ui/FormField";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import StatusBadge from "../../components/ui/StatusBadge";

/**
 * Admin User & RBAC Role Management page (Phase 6).
 */
export default function UsersManagementPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");
  const [roleFilter, setRoleFilter] = useState("");

  // Create user modal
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
  const [createError, setCreateError] = useState("");
  const [creating, setCreating] = useState(false);

  // Change role modal
  const [roleTarget, setRoleTarget] = useState(null);
  const [newRoleSlug, setNewRoleSlug] = useState("student");
  const [updatingRole, setUpdatingRole] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchAdminUsers({
        limit: 100,
        ...(roleFilter ? { role: roleFilter } : {}),
      });
      setUsers(res?.data?.items || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load users.");
    } finally {
      setLoading(false);
    }
  }, [roleFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleToggleStatus = async (row) => {
    setError("");
    setBanner("");
    try {
      await toggleUserStatus(row.id, !row.isActive);
      setBanner(
        `${row.email} is now ${!row.isActive ? "active" : "deactivated"}.`
      );
      await loadUsers();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update user status.");
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreateError("");
    setCreateErrors({});
    setCreating(true);
    try {
      const res = await createUserRequest({
        ...createForm,
        firstName: createForm.firstName.trim(),
        lastName: createForm.lastName.trim(),
        email: createForm.email.trim(),
      });
      setBanner(`Created user ${res?.data?.user?.email}.`);
      setCreateOpen(false);
      setCreateForm({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        password: "",
        roleSlug: "student",
      });
      await loadUsers();
    } catch (err) {
      const serverErrors = err.response?.data?.errors;
      if (Array.isArray(serverErrors)) {
        const mapped = {};
        for (const item of serverErrors) mapped[item.field] = item.message;
        setCreateErrors(mapped);
      }
      setCreateError(err.response?.data?.message || "Failed to create user.");
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateRole = async (e) => {
    e.preventDefault();
    if (!roleTarget) return;
    setUpdatingRole(true);
    setError("");
    try {
      await changeUserRole(roleTarget.id, newRoleSlug);
      setBanner(`Updated role for ${roleTarget.email} to ${newRoleSlug}.`);
      setRoleTarget(null);
      await loadUsers();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update role.");
    } finally {
      setUpdatingRole(false);
    }
  };

  const columns = [
    {
      key: "fullName",
      label: "User",
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{row.fullName}</p>
          <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            {row.email}
          </p>
        </div>
      ),
    },
    {
      key: "roleNames",
      label: "Role",
      sortable: true,
      render: (row) => (
        <StatusBadge tone="navy">{row.roleNames || "Unassigned"}</StatusBadge>
      ),
    },
    {
      key: "isActive",
      label: "Status",
      sortable: true,
      render: (row) => (
        <StatusBadge tone={row.isActive ? "success" : "danger"}>
          {row.isActive ? "Active" : "Inactive"}
        </StatusBadge>
      ),
    },
    {
      key: "lastLoginAt",
      label: "Last Sign-in",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-slate-500">
          {row.lastLoginAt ? new Date(row.lastLoginAt).toLocaleString() : "Never"}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (row) => {
        const isSelf = Number(row.id) === Number(currentUser?.id);
        return (
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              icon={Shield}
              disabled={isSelf}
              onClick={() => {
                setRoleTarget(row);
                setNewRoleSlug(row.primaryRoleSlug || "student");
              }}
            >
              Role
            </Button>
            <Button
              size="sm"
              variant="ghost"
              icon={row.isActive ? UserX : UserCheck}
              disabled={isSelf}
              onClick={() => handleToggleStatus(row)}
              className={
                row.isActive
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-emerald-600 dark:text-emerald-400"
              }
            >
              {row.isActive ? "Disable" : "Enable"}
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="User & Role Management"
        subtitle="Manage portal accounts, assign RBAC roles, and activate or suspend access."
        badge={`${users.length} Users`}
        badgeTone="navy"
        actions={
          <>
            <Button
              variant="outline"
              icon={RefreshCw}
              loading={loading}
              onClick={loadUsers}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              icon={UserPlus}
              onClick={() => setCreateOpen(true)}
            >
              Create User
            </Button>
          </>
        }
      />

      {banner && (
        <Alert tone="success" title="User Updated">
          {banner}
        </Alert>
      )}
      {error && (
        <Alert tone="error" title="Error">
          {error}
        </Alert>
      )}

      <DataTable
        columns={columns}
        data={users}
        rowKey="id"
        loading={loading}
        pageSize={10}
        searchPlaceholder="Search by name, email, or phone..."
        toolbarActions={
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-700 focus:border-blue-950 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">All Roles</option>
            {DEMO_ROLE_DIRECTORY.map((r) => (
              <option key={r.slug} value={r.slug}>
                {r.label}
              </option>
            ))}
          </select>
        }
      />

      {/* Create User Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Portal User"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              icon={UserPlus}
              loading={creating}
              onClick={handleCreateUser}
            >
              Create User
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateUser} className="space-y-3.5">
          {createError && (
            <Alert tone="error" title="Validation Error">
              {createError}
            </Alert>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput
              id="um-first"
              label="First Name"
              required
              value={createForm.firstName}
              onChange={(e) =>
                setCreateForm((p) => ({ ...p, firstName: e.target.value }))
              }
              error={createErrors.firstName}
            />
            <FormInput
              id="um-last"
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
            id="um-email"
            type="email"
            label="Email"
            required
            value={createForm.email}
            onChange={(e) => setCreateForm((p) => ({ ...p, email: e.target.value }))}
            error={createErrors.email}
          />
          <FormSelect
            id="um-role"
            label="Role"
            required
            value={createForm.roleSlug}
            onChange={(e) => setCreateForm((p) => ({ ...p, roleSlug: e.target.value }))}
            options={DEMO_ROLE_DIRECTORY.map((r) => ({ value: r.slug, label: r.label }))}
          />
          <FormInput
            id="um-password"
            type="password"
            label="Password"
            required
            hint="Min 8 chars with uppercase, lowercase, and a number."
            value={createForm.password}
            onChange={(e) =>
              setCreateForm((p) => ({ ...p, password: e.target.value }))
            }
            error={createErrors.password}
          />
        </form>
      </Modal>

      {/* Change Role Modal */}
      <Modal
        open={Boolean(roleTarget)}
        onClose={() => setRoleTarget(null)}
        title="Change User Role"
        subtitle={roleTarget ? `${roleTarget.fullName} (${roleTarget.email})` : ""}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setRoleTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={updatingRole}
              onClick={handleUpdateRole}
            >
              Update Role
            </Button>
          </>
        }
      >
        <form onSubmit={handleUpdateRole} className="space-y-3">
          <FormSelect
            id="um-edit-role"
            label="Select New Role"
            value={newRoleSlug}
            onChange={(e) => setNewRoleSlug(e.target.value)}
            options={DEMO_ROLE_DIRECTORY.map((r) => ({ value: r.slug, label: r.label }))}
          />
        </form>
      </Modal>
    </div>
  );
}
