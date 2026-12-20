import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import {
  activateAcademicYear,
  createAcademicYear,
  createCourse,
  createCourseSemester,
  deleteCourse,
  deleteSemester,
  fetchAcademicYears,
  fetchCourses,
  fetchCourseSemesters,
  fetchDepartments,
  updateCourse,
} from "../../services/adminService";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import DataTable from "../../components/ui/DataTable";
import { FormInput, FormSelect } from "../../components/ui/FormField";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import StatusBadge from "../../components/ui/StatusBadge";

const DEGREE_OPTIONS = [
  { value: "diploma", label: "Diploma" },
  { value: "undergraduate", label: "Undergraduate (UG)" },
  { value: "postgraduate", label: "Postgraduate (PG)" },
  { value: "doctorate", label: "Doctorate (PhD)" },
];

const EMPTY_COURSE_FORM = {
  departmentId: "",
  code: "",
  name: "",
  degreeLevel: "undergraduate",
  durationYears: "4",
  totalSemesters: "8",
  autoGenerateSemesters: true,
};

/**
 * Course, Semester, and Academic Year Management page (Phase 6).
 */
export default function CoursesSemestersPage() {
  const [courses, setCourses] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");
  const [deptFilter, setDeptFilter] = useState("");

  // Course modal
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [courseForm, setCourseForm] = useState(EMPTY_COURSE_FORM);
  const [courseErrors, setCourseErrors] = useState({});
  const [courseModalError, setCourseModalError] = useState("");
  const [savingCourse, setSavingCourse] = useState(false);

  // Semester manager modal
  const [semModalOpen, setSemModalOpen] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [semesters, setSemesters] = useState([]);
  const [semLoading, setSemLoading] = useState(false);
  const [newSemForm, setNewSemForm] = useState({ semesterNumber: "", name: "" });
  const [semError, setSemError] = useState("");

  // Academic Year modal
  const [yearModalOpen, setYearModalOpen] = useState(false);
  const [yearForm, setYearForm] = useState({
    name: "",
    startDate: "",
    endDate: "",
    isCurrent: true,
  });
  const [yearError, setYearError] = useState("");
  const [savingYear, setSavingYear] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [courseRes, deptRes, yearRes] = await Promise.all([
        fetchCourses({
          limit: 100,
          ...(deptFilter ? { departmentId: deptFilter } : {}),
        }),
        fetchDepartments({ limit: 100 }),
        fetchAcademicYears(),
      ]);
      setCourses(courseRes?.data?.items || []);
      setDepartments(deptRes?.data?.items || []);
      setAcademicYears(yearRes?.data?.items || []);
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Failed to load courses."
      );
    } finally {
      setLoading(false);
    }
  }, [deptFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreateCourse = () => {
    setEditingCourse(null);
    setCourseForm({
      ...EMPTY_COURSE_FORM,
      departmentId: departments[0]?.id ? String(departments[0].id) : "",
    });
    setCourseErrors({});
    setCourseModalError("");
    setCourseModalOpen(true);
  };

  const openEditCourse = (course) => {
    setEditingCourse(course);
    setCourseForm({
      departmentId: String(course.departmentId),
      code: course.code,
      name: course.name,
      degreeLevel: course.degreeLevel,
      durationYears: String(course.durationYears),
      totalSemesters: String(course.totalSemesters),
      autoGenerateSemesters: false,
    });
    setCourseErrors({});
    setCourseModalError("");
    setCourseModalOpen(true);
  };

  const handleSaveCourse = async (e) => {
    e.preventDefault();
    setCourseModalError("");
    const nextErrors = {};
    if (!courseForm.departmentId) nextErrors.departmentId = "Select a department.";
    if (!courseForm.code.trim()) nextErrors.code = "Course code is required.";
    if (!courseForm.name.trim()) nextErrors.name = "Course name is required.";
    if (Object.keys(nextErrors).length > 0) {
      setCourseErrors(nextErrors);
      return;
    }

    const payload = {
      departmentId: Number(courseForm.departmentId),
      code: courseForm.code.trim().toUpperCase(),
      name: courseForm.name.trim(),
      degreeLevel: courseForm.degreeLevel,
      durationYears: Number(courseForm.durationYears),
      totalSemesters: Number(courseForm.totalSemesters),
      ...(editingCourse ? {} : { autoGenerateSemesters: courseForm.autoGenerateSemesters }),
    };

    setSavingCourse(true);
    try {
      if (editingCourse) {
        await updateCourse(editingCourse.id, payload);
        setBanner(`Updated course "${payload.name}".`);
      } else {
        await createCourse(payload);
        setBanner(
          `Created course "${payload.name}"${
            payload.autoGenerateSemesters
              ? ` with ${payload.totalSemesters} semesters`
              : ""
          }.`
        );
      }
      setCourseModalOpen(false);
      await loadAll();
    } catch (err) {
      const serverErrors = err.response?.data?.errors;
      if (Array.isArray(serverErrors)) {
        const mapped = {};
        for (const item of serverErrors) mapped[item.field] = item.message;
        setCourseErrors(mapped);
      }
      setCourseModalError(err.response?.data?.message || "Failed to save course.");
    } finally {
      setSavingCourse(false);
    }
  };

  const handleDeleteCourse = async (course) => {
    setError("");
    setBanner("");
    try {
      await deleteCourse(course.id);
      setBanner(`Deleted course "${course.name}".`);
      await loadAll();
    } catch (err) {
      setError(
        err.response?.data?.message || "Cannot delete course with linked records."
      );
    }
  };

  const openSemesterDrawer = async (course) => {
    setSelectedCourse(course);
    setSemModalOpen(true);
    setSemLoading(true);
    setSemError("");
    try {
      const res = await fetchCourseSemesters(course.id);
      const list = res?.data?.semesters || [];
      setSemesters(list);
      const nextNum = list.length + 1;
      setNewSemForm({ semesterNumber: String(nextNum), name: `Semester ${nextNum}` });
    } catch (err) {
      setSemError(err.response?.data?.message || "Failed to load semesters.");
    } finally {
      setSemLoading(false);
    }
  };

  const handleAddSemester = async (e) => {
    e.preventDefault();
    if (!selectedCourse) return;
    setSemError("");
    try {
      await createCourseSemester(selectedCourse.id, {
        semesterNumber: Number(newSemForm.semesterNumber),
        name: newSemForm.name.trim(),
      });
      await openSemesterDrawer(selectedCourse);
      await loadAll();
    } catch (err) {
      setSemError(err.response?.data?.message || "Failed to add semester.");
    }
  };

  const handleRemoveSemester = async (semId) => {
    if (!selectedCourse) return;
    setSemError("");
    try {
      await deleteSemester(semId);
      await openSemesterDrawer(selectedCourse);
      await loadAll();
    } catch (err) {
      setSemError(err.response?.data?.message || "Cannot delete semester in use.");
    }
  };

  const handleCreateYear = async (e) => {
    e.preventDefault();
    setYearError("");
    setSavingYear(true);
    try {
      await createAcademicYear(yearForm);
      setBanner(`Added academic year "${yearForm.name}".`);
      setYearModalOpen(false);
      setYearForm({ name: "", startDate: "", endDate: "", isCurrent: false });
      await loadAll();
    } catch (err) {
      setYearError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          "Failed to create academic year."
      );
    } finally {
      setSavingYear(false);
    }
  };

  const handleActivateYear = async (yearId) => {
    setError("");
    try {
      await activateAcademicYear(yearId);
      setBanner("Active academic year updated.");
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update active year.");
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
      label: "Course / Program",
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{row.name}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {row.departmentName}
          </p>
        </div>
      ),
    },
    {
      key: "degreeLevel",
      label: "Level",
      sortable: true,
      render: (row) => (
        <StatusBadge tone="info" className="capitalize">
          {row.degreeLevel}
        </StatusBadge>
      ),
    },
    {
      key: "configuredSemesters",
      label: "Semesters",
      sortable: true,
      render: (row) => (
        <span className="text-xs">
          {row.configuredSemesters ?? 0} / {row.totalSemesters}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant="secondary"
            icon={Layers}
            onClick={() => openSemesterDrawer(row)}
          >
            Semesters
          </Button>
          <Button
            size="sm"
            variant="outline"
            icon={Pencil}
            onClick={() => openEditCourse(row)}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={Trash2}
            onClick={() => handleDeleteCourse(row)}
            className="text-rose-600 hover:bg-rose-50 dark:text-rose-400"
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
        title="Courses, Semesters & Academic Years"
        subtitle="Configure degree programs, auto-generate semesters, and manage the active academic year."
        badge={`${courses.length} Courses`}
        badgeTone="navy"
        actions={
          <>
            <Button
              variant="outline"
              icon={RefreshCw}
              loading={loading}
              onClick={loadAll}
            >
              Refresh
            </Button>
            <Button
              variant="outline"
              icon={Calendar}
              onClick={() => setYearModalOpen(true)}
            >
              New Academic Year
            </Button>
            <Button variant="primary" icon={Plus} onClick={openCreateCourse}>
              Add Course
            </Button>
          </>
        }
      />

      {banner && (
        <Alert tone="success" title="Updated">
          {banner}
        </Alert>
      )}
      {error && (
        <Alert tone="error" title="Error">
          {error}
        </Alert>
      )}

      {/* Academic Years Strip */}
      <Card>
        <CardHeader
          title="Academic Years"
          subtitle="Select which academic session is currently active across the ERP"
          icon={Calendar}
        />
        <CardContent className="flex flex-wrap gap-3">
          {academicYears.length === 0 ? (
            <p className="text-xs text-slate-500">No academic years configured yet.</p>
          ) : (
            academicYears.map((yr) => (
              <div
                key={yr.id}
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                  yr.isCurrent
                    ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30"
                    : "border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50"
                }`}
              >
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {yr.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {yr.startDate} → {yr.endDate}
                  </p>
                </div>
                {yr.isCurrent ? (
                  <StatusBadge tone="success">
                    <CheckCircle2 className="mr-1 h-3 w-3" />
                    Current
                  </StatusBadge>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleActivateYear(yr.id)}
                  >
                    Set Current
                  </Button>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Courses Table */}
      <DataTable
        columns={columns}
        data={courses}
        rowKey="id"
        loading={loading}
        pageSize={8}
        searchPlaceholder="Search courses by code, name, or department..."
        toolbarActions={
          <select
            aria-label="Filter by department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-700 focus:border-blue-950 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code} — {d.name}
              </option>
            ))}
          </select>
        }
        emptyTitle="No courses configured"
        emptyDescription="Create a department first, then click Add Course to configure a degree program."
      />

      {/* Create / Edit Course Modal */}
      <Modal
        open={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        title={editingCourse ? "Edit Course" : "Create Course"}
        subtitle="Automatically generates semesters 1..N when enabled."
        footer={
          <>
            <Button variant="outline" onClick={() => setCourseModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              icon={BookOpen}
              loading={savingCourse}
              onClick={handleSaveCourse}
            >
              {editingCourse ? "Save Changes" : "Create Course"}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveCourse} className="space-y-4">
          {courseModalError && (
            <Alert tone="error" title="Save Error">
              {courseModalError}
            </Alert>
          )}
          <FormSelect
            id="course-dept"
            label="Department"
            required
            value={courseForm.departmentId}
            onChange={(e) =>
              setCourseForm((p) => ({ ...p, departmentId: e.target.value }))
            }
            error={courseErrors.departmentId}
            options={departments.map((d) => ({
              value: String(d.id),
              label: `${d.code} — ${d.name}`,
            }))}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <FormInput
              id="course-code"
              label="Course Code"
              required
              placeholder="BTECH-CSE"
              value={courseForm.code}
              onChange={(e) => setCourseForm((p) => ({ ...p, code: e.target.value }))}
              error={courseErrors.code}
            />
            <div className="sm:col-span-2">
              <FormInput
                id="course-name"
                label="Course Name"
                required
                placeholder="B.Tech in Computer Science"
                value={courseForm.name}
                onChange={(e) => setCourseForm((p) => ({ ...p, name: e.target.value }))}
                error={courseErrors.name}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <FormSelect
              id="course-degree"
              label="Degree Level"
              value={courseForm.degreeLevel}
              onChange={(e) =>
                setCourseForm((p) => ({ ...p, degreeLevel: e.target.value }))
              }
              options={DEGREE_OPTIONS}
            />
            <FormInput
              id="course-duration"
              type="number"
              min={1}
              max={8}
              label="Duration (Years)"
              value={courseForm.durationYears}
              onChange={(e) =>
                setCourseForm((p) => ({ ...p, durationYears: e.target.value }))
              }
            />
            <FormInput
              id="course-sems"
              type="number"
              min={1}
              max={16}
              label="Total Semesters"
              value={courseForm.totalSemesters}
              onChange={(e) =>
                setCourseForm((p) => ({ ...p, totalSemesters: e.target.value }))
              }
            />
          </div>

          {!editingCourse && (
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={courseForm.autoGenerateSemesters}
                onChange={(e) =>
                  setCourseForm((p) => ({
                    ...p,
                    autoGenerateSemesters: e.target.checked,
                  }))
                }
                className="h-4 w-4 rounded border-slate-300"
              />
              Auto-generate Semester 1 through Semester {courseForm.totalSemesters || 8}
            </label>
          )}
        </form>
      </Modal>

      {/* Semesters Modal */}
      <Modal
        open={semModalOpen}
        onClose={() => setSemModalOpen(false)}
        title={`Semesters — ${selectedCourse?.name || ""}`}
        subtitle={`Course Code: ${selectedCourse?.code || ""}`}
      >
        <div className="space-y-4">
          {semError && (
            <Alert tone="error" title="Semester Error">
              {semError}
            </Alert>
          )}

          <form onSubmit={handleAddSemester} className="grid gap-2 sm:grid-cols-5">
            <div className="sm:col-span-1">
              <FormInput
                id="sem-num"
                type="number"
                min={1}
                max={16}
                placeholder="#"
                value={newSemForm.semesterNumber}
                onChange={(e) =>
                  setNewSemForm((p) => ({ ...p, semesterNumber: e.target.value }))
                }
              />
            </div>
            <div className="sm:col-span-3">
              <FormInput
                id="sem-name"
                placeholder="Semester 9"
                value={newSemForm.name}
                onChange={(e) =>
                  setNewSemForm((p) => ({ ...p, name: e.target.value }))
                }
              />
            </div>
            <Button type="submit" variant="primary" icon={Plus}>
              Add
            </Button>
          </form>

          {semLoading ? (
            <p className="text-xs text-slate-500">Loading semesters...</p>
          ) : semesters.length === 0 ? (
            <p className="text-xs text-slate-500">No semesters configured yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {semesters.map((sem) => (
                <li
                  key={sem.id}
                  className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {sem.name}
                    </span>
                    <span className="ml-2 text-slate-400">
                      (#{sem.semesterNumber})
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={Trash2}
                    onClick={() => handleRemoveSemester(sem.id)}
                    className="text-rose-600 dark:text-rose-400"
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Modal>

      {/* New Academic Year Modal */}
      <Modal
        open={yearModalOpen}
        onClose={() => setYearModalOpen(false)}
        title="Add Academic Year"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setYearModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={savingYear}
              onClick={handleCreateYear}
            >
              Save Academic Year
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateYear} className="space-y-3.5">
          {yearError && (
            <Alert tone="error" title="Invalid Academic Year">
              {yearError}
            </Alert>
          )}
          <FormInput
            id="ay-name"
            label="Year Label"
            required
            placeholder="2027-2028"
            value={yearForm.name}
            onChange={(e) => setYearForm((p) => ({ ...p, name: e.target.value }))}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput
              id="ay-start"
              type="date"
              label="Start Date"
              required
              value={yearForm.startDate}
              onChange={(e) =>
                setYearForm((p) => ({ ...p, startDate: e.target.value }))
              }
            />
            <FormInput
              id="ay-end"
              type="date"
              label="End Date"
              required
              value={yearForm.endDate}
              onChange={(e) =>
                setYearForm((p) => ({ ...p, endDate: e.target.value }))
              }
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={yearForm.isCurrent}
              onChange={(e) =>
                setYearForm((p) => ({ ...p, isCurrent: e.target.checked }))
              }
            />
            Set as active academic year immediately
          </label>
        </form>
      </Modal>
    </div>
  );
}
