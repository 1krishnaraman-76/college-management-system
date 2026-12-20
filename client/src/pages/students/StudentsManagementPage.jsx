import { useCallback, useEffect, useState } from "react";
import { GraduationCap, Pencil, Plus, RefreshCw } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  fetchAcademicYears,
  fetchCourses,
  fetchCourseSemesters,
  fetchDepartments,
} from "../../services/adminService";
import {
  createStudent,
  fetchParentOptions,
  fetchStudents,
  updateStudent,
} from "../../services/erpService";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import DataTable from "../../components/ui/DataTable";
import { FormInput, FormSelect } from "../../components/ui/FormField";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import StatusBadge from "../../components/ui/StatusBadge";

const INITIAL_FORM = {
  firstName: "",
  lastName: "",
  email: "",
  password: "",
  phone: "",
  departmentId: "",
  courseId: "",
  currentSemesterId: "",
  academicYearId: "",
  parentId: "",
  rollNumber: "",
  registrationNumber: "",
  admissionDate: new Date().toISOString().slice(0, 10),
  gender: "male",
  status: "active",
};

/**
 * Student Directory & Admissions Management (Phase 7).
 */
export default function StudentsManagementPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole("super_admin", "college_admin");

  const [students, setStudents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [years, setYears] = useState([]);
  const [parents, setParents] = useState([]);

  const [deptFilter, setDeptFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [modalError, setModalError] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [studRes, deptRes, courseRes, yearRes] = await Promise.all([
        fetchStudents({ limit: 100, ...(deptFilter ? { departmentId: deptFilter } : {}) }),
        fetchDepartments({ limit: 100 }),
        fetchCourses({ limit: 100 }),
        fetchAcademicYears(),
      ]);
      setStudents(studRes?.data?.items || []);
      setDepartments(deptRes?.data?.items || []);
      setCourses(courseRes?.data?.items || []);
      setYears(yearRes?.data?.items || []);

      if (canEdit) {
        const pRes = await fetchParentOptions();
        setParents(pRes?.data?.items || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load students.");
    } finally {
      setLoading(false);
    }
  }, [deptFilter, canEdit]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!form.courseId) {
      setSemesters([]);
      return;
    }
    fetchCourseSemesters(form.courseId)
      .then((res) => {
        const list = res?.data?.semesters || [];
        setSemesters(list);
        if (list.length > 0 && !form.currentSemesterId) {
          setForm((p) => ({ ...p, currentSemesterId: String(list[0].id) }));
        }
      })
      .catch(() => setSemesters([]));
  }, [form.courseId]);

  const openCreate = () => {
    setEditing(null);
    const defaultDept = departments[0]?.id ? String(departments[0].id) : "";
    const defaultCourse = courses[0]?.id ? String(courses[0].id) : "";
    const currentYear = years.find((y) => y.isCurrent) || years[0];
    setForm({
      ...INITIAL_FORM,
      departmentId: defaultDept,
      courseId: defaultCourse,
      academicYearId: currentYear?.id ? String(currentYear.id) : "",
    });
    setFieldErrors({});
    setModalError("");
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      ...INITIAL_FORM,
      firstName: row.firstName,
      lastName: row.lastName,
      email: row.email,
      phone: row.phone || "",
      departmentId: String(row.departmentId),
      courseId: String(row.courseId),
      currentSemesterId: String(row.currentSemesterId),
      academicYearId: String(row.academicYearId),
      parentId: row.parentId ? String(row.parentId) : "",
      rollNumber: row.rollNumber,
      registrationNumber: row.registrationNumber,
      admissionDate: row.admissionDate,
      gender: row.gender || "male",
      status: row.status,
    });
    setFieldErrors({});
    setModalError("");
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setModalError("");
    setFieldErrors({});
    setSaving(true);
    try {
      if (editing) {
        await updateStudent(editing.id, {
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          phone: form.phone.trim() || null,
          departmentId: Number(form.departmentId),
          courseId: Number(form.courseId),
          currentSemesterId: Number(form.currentSemesterId),
          parentId: form.parentId ? Number(form.parentId) : null,
          gender: form.gender,
          status: form.status,
        });
        setBanner(`Updated student ${form.firstName} ${form.lastName}.`);
      } else {
        await createStudent({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: form.email.trim(),
          password: form.password,
          phone: form.phone.trim() || null,
          departmentId: Number(form.departmentId),
          courseId: Number(form.courseId),
          currentSemesterId: Number(form.currentSemesterId),
          academicYearId: Number(form.academicYearId),
          parentId: form.parentId ? Number(form.parentId) : null,
          rollNumber: form.rollNumber.trim().toUpperCase(),
          registrationNumber: form.registrationNumber.trim().toUpperCase(),
          admissionDate: form.admissionDate,
          gender: form.gender,
        });
        setBanner(`Admitted student ${form.firstName} ${form.lastName} (${form.rollNumber}).`);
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
      setModalError(err.response?.data?.message || "Failed to save student.");
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: "rollNumber",
      label: "Roll No",
      sortable: true,
      render: (r) => <StatusBadge tone="navy">{r.rollNumber}</StatusBadge>,
    },
    {
      key: "fullName",
      label: "Student",
      sortable: true,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{r.fullName}</p>
          <p className="font-mono text-[11px] text-slate-500">{r.email}</p>
        </div>
      ),
    },
    {
      key: "courseName",
      label: "Program & Semester",
      sortable: true,
      render: (r) => (
        <div>
          <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
            {r.departmentCode} • {r.courseCode}
          </p>
          <p className="text-[11px] text-slate-500">{r.semesterName}</p>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      render: (r) => (
        <StatusBadge tone={r.status === "active" ? "success" : "warning"}>
          {r.status}
        </StatusBadge>
      ),
    },
    ...(canEdit
      ? [
          {
            key: "actions",
            label: "Actions",
            render: (r) => (
              <Button size="sm" variant="outline" icon={Pencil} onClick={() => openEdit(r)}>
                Edit
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Management"
        subtitle="Manage student admissions, course enrollments, parent links, and academic status."
        badge={`${students.length} Students`}
        badgeTone="navy"
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} loading={loading} onClick={loadData}>
              Refresh
            </Button>
            {canEdit && (
              <Button variant="primary" icon={Plus} onClick={openCreate}>
                Admit Student
              </Button>
            )}
          </>
        }
      />

      {banner && <Alert tone="success" title="Saved">{banner}</Alert>}
      {error && <Alert tone="error" title="Error">{error}</Alert>}

      <DataTable
        columns={columns}
        data={students}
        rowKey="id"
        loading={loading}
        pageSize={8}
        searchPlaceholder="Search by roll number, name, or email..."
        toolbarActions={
          <select
            aria-label="Filter by department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code} — {d.name}
              </option>
            ))}
          </select>
        }
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Student Record" : "Admit New Student"}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" icon={GraduationCap} loading={saving} onClick={handleSave}>
              {editing ? "Save Changes" : "Admit Student"}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          {modalError && <Alert tone="error" title="Validation Error">{modalError}</Alert>}
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput
              id="st-first"
              label="First Name"
              required
              value={form.firstName}
              onChange={(e) => setForm((p) => ({ ...p, firstName: e.target.value }))}
              error={fieldErrors.firstName}
            />
            <FormInput
              id="st-last"
              label="Last Name"
              required
              value={form.lastName}
              onChange={(e) => setForm((p) => ({ ...p, lastName: e.target.value }))}
              error={fieldErrors.lastName}
            />
          </div>
          {!editing && (
            <div className="grid gap-3 sm:grid-cols-2">
              <FormInput
                id="st-email"
                type="email"
                label="Email"
                required
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                error={fieldErrors.email}
              />
              <FormInput
                id="st-pass"
                type="password"
                label="Portal Password"
                required
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                error={fieldErrors.password}
              />
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <FormInput
              id="st-roll"
              label="Roll Number"
              required
              disabled={Boolean(editing)}
              value={form.rollNumber}
              onChange={(e) => setForm((p) => ({ ...p, rollNumber: e.target.value }))}
              error={fieldErrors.rollNumber}
            />
            <FormInput
              id="st-reg"
              label="Registration No."
              required
              disabled={Boolean(editing)}
              value={form.registrationNumber}
              onChange={(e) =>
                setForm((p) => ({ ...p, registrationNumber: e.target.value }))
              }
              error={fieldErrors.registrationNumber}
            />
            <FormInput
              id="st-adm"
              type="date"
              label="Admission Date"
              required
              disabled={Boolean(editing)}
              value={form.admissionDate}
              onChange={(e) => setForm((p) => ({ ...p, admissionDate: e.target.value }))}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <FormSelect
              id="st-dept"
              label="Department"
              required
              value={form.departmentId}
              onChange={(e) => setForm((p) => ({ ...p, departmentId: e.target.value }))}
              options={departments.map((d) => ({ value: String(d.id), label: d.name }))}
            />
            <FormSelect
              id="st-course"
              label="Course"
              required
              value={form.courseId}
              onChange={(e) =>
                setForm((p) => ({ ...p, courseId: e.target.value, currentSemesterId: "" }))
              }
              options={courses.map((c) => ({ value: String(c.id), label: c.name }))}
            />
            <FormSelect
              id="st-sem"
              label="Current Semester"
              required
              value={form.currentSemesterId}
              onChange={(e) =>
                setForm((p) => ({ ...p, currentSemesterId: e.target.value }))
              }
              options={semesters.map((s) => ({ value: String(s.id), label: s.name }))}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {!editing && (
              <FormSelect
                id="st-year"
                label="Academic Year"
                required
                value={form.academicYearId}
                onChange={(e) =>
                  setForm((p) => ({ ...p, academicYearId: e.target.value }))
                }
                options={years.map((y) => ({ value: String(y.id), label: y.name }))}
              />
            )}
            <FormSelect
              id="st-parent"
              label="Linked Parent (Optional)"
              placeholder="No parent linked"
              value={form.parentId}
              onChange={(e) => setForm((p) => ({ ...p, parentId: e.target.value }))}
              options={parents.map((p) => ({
                value: String(p.id),
                label: `${p.fullName} (${p.email})`,
              }))}
            />
            <FormSelect
              id="st-gender"
              label="Gender"
              value={form.gender}
              onChange={(e) => setForm((p) => ({ ...p, gender: e.target.value }))}
              options={["male", "female", "other"]}
            />
            {editing && (
              <FormSelect
                id="st-status"
                label="Status"
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                options={["active", "graduated", "suspended", "dropped"]}
              />
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}
