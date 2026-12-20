import { useCallback, useEffect, useState } from "react";
import { Building2, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import {
  createDepartment,
  deleteDepartment,
  fetchDepartments,
  fetchHodCandidates,
  updateDepartment,
} from "../../services/adminService";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import DataTable from "../../components/ui/DataTable";
import { FormInput, FormSelect, FormTextarea } from "../../components/ui/FormField";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import StatusBadge from "../../components/ui/StatusBadge";

const EMPTY_FORM = {
  code: "",
  name: "",
  description: "",
  hodUserId: "",
};

/**
 * Department Management page with full MySQL CRUD and HOD assignment.
 */
export default function DepartmentsPage() {
  const [departments, setDepartments] = useState([]);
  const [hodCandidates, setHodCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [modalError, setModalError] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [deptRes, hodRes] = await Promise.all([
        fetchDepartments({ limit: 100 }),
        fetchHodCandidates(),
      ]);
      setDepartments(deptRes?.data?.items || []);
      setHodCandidates(hodRes?.data?.items || []);
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Failed to load departments."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingDept(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setModalError("");
    setModalOpen(true);
  };

  const openEditModal = (dept) => {
    setEditingDept(dept);
    setForm({
      code: dept.code || "",
      name: dept.name || "",
      description: dept.description || "",
      hodUserId: dept.hodUserId ? String(dept.hodUserId) : "",
    });
    setFieldErrors({});
    setModalError("");
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setModalError("");
    const nextErrors = {};
    if (!form.code.trim() || form.code.trim().length < 2) {
      nextErrors.code = "Department code must be at least 2 characters.";
    }
    if (!form.name.trim() || form.name.trim().length < 3) {
      nextErrors.name = "Department name must be at least 3 characters.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    const payload = {
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      description: form.description.trim() || null,
      hodUserId: form.hodUserId ? Number(form.hodUserId) : null,
    };

    setSaving(true);
    try {
      if (editingDept) {
        await updateDepartment(editingDept.id, payload);
        setBanner(`Updated department "${payload.name}" (${payload.code}).`);
      } else {
        await createDepartment(payload);
        setBanner(`Created department "${payload.name}" (${payload.code}).`);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      const serverErrors = err.response?.data?.errors;
      if (Array.isArray(serverErrors)) {
        const mapped = {};
        for (const item of serverErrors) mapped[item.field] = item.message;
        setFieldErrors(mapped);
      }
      setModalError(err.response?.data?.message || "Failed to save department.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (dept) => {
    setError("");
    setBanner("");
    try {
      await deleteDepartment(dept.id);
      setBanner(`Deleted department "${dept.name}".`);
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          `Cannot delete "${dept.name}". Remove linked courses or students first.`
      );
    }
  };

  const columns = [
    {
      key: "code",
      label: "Code",
      sortable: true,
      render: (row) => <StatusBadge tone="navy">{row.code}</StatusBadge>,
    },
    {
      key: "name",
      label: "Department Name",
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{row.name}</p>
          {row.description && (
            <p className="line-clamp-1 text-[11px] text-slate-500 dark:text-slate-400">
              {row.description}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "hodName",
      label: "Head of Dept (HOD)",
      sortable: true,
      render: (row) =>
        row.hodName ? (
          <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
            {row.hodName}
          </span>
        ) : (
          <span className="text-xs text-slate-400">Unassigned</span>
        ),
    },
    {
      key: "coursesCount",
      label: "Courses",
      sortable: true,
      render: (row) => <span>{row.coursesCount ?? 0}</span>,
    },
    {
      key: "studentsCount",
      label: "Students",
      sortable: true,
      render: (row) => <span>{row.studentsCount ?? 0}</span>,
    },
    {
      key: "actions",
      label: "Actions",
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            icon={Pencil}
            onClick={() => openEditModal(row)}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={Trash2}
            onClick={() => handleDelete(row)}
            className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Department Management"
        subtitle="Create academic departments, assign Heads of Department (HODs), and track programs."
        badge={`${departments.length} Departments`}
        badgeTone="navy"
        actions={
          <>
            <Button
              variant="outline"
              icon={RefreshCw}
              loading={loading}
              onClick={loadData}
            >
              Refresh
            </Button>
            <Button variant="primary" icon={Plus} onClick={openCreateModal}>
              Add Department
            </Button>
          </>
        }
      />

      {banner && (
        <Alert tone="success" title="Department Saved">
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
        data={departments}
        rowKey="id"
        loading={loading}
        pageSize={8}
        searchPlaceholder="Search departments by code or name..."
        emptyTitle="No departments yet"
        emptyDescription="Click Add Department to create Computer Science, Electronics, or Business Administration."
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingDept ? "Edit Department" : "Create Department"}
        subtitle="Saved directly to the MySQL departments table."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              icon={Building2}
              loading={saving}
              onClick={handleSave}
            >
              {editingDept ? "Save Changes" : "Create Department"}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          {modalError && (
            <Alert tone="error" title="Validation / Save Error">
              {modalError}
            </Alert>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <FormInput
              id="dept-code"
              label="Code"
              required
              placeholder="CSE"
              value={form.code}
              onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
              error={fieldErrors.code}
            />
            <div className="sm:col-span-2">
              <FormInput
                id="dept-name"
                label="Department Name"
                required
                placeholder="Computer Science & Engineering"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                error={fieldErrors.name}
              />
            </div>
          </div>

          <FormSelect
            id="dept-hod"
            label="Head of Department (Optional)"
            placeholder="No HOD assigned yet"
            value={form.hodUserId}
            onChange={(e) => setForm((p) => ({ ...p, hodUserId: e.target.value }))}
            options={hodCandidates.map((u) => ({
              value: String(u.id),
              label: `${u.fullName} (${u.roleName})`,
            }))}
          />

          <FormTextarea
            id="dept-desc"
            label="Description"
            placeholder="Brief overview of programs and labs..."
            value={form.description}
            onChange={(e) =>
              setForm((p) => ({ ...p, description: e.target.value }))
            }
          />
        </form>
      </Modal>
    </div>
  );
}
