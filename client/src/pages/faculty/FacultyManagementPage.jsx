import { useCallback, useEffect, useState } from "react";
import { BookOpen, Link2, Plus, RefreshCw, Trash2, Users } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  fetchAcademicYears,
  fetchCourses,
  fetchCourseSemesters,
  fetchDepartments,
} from "../../services/adminService";
import {
  assignFacultySubject,
  createFaculty,
  createSubject,
  deleteSubject,
  fetchFaculty,
  fetchFacultyAssignments,
  fetchSubjects,
  removeFacultyAssignment,
} from "../../services/erpService";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import DataTable from "../../components/ui/DataTable";
import { FormInput, FormSelect } from "../../components/ui/FormField";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import StatusBadge from "../../components/ui/StatusBadge";

/**
 * Faculty & Subject Management Page (Phase 8).
 */
export default function FacultyManagementPage() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole("super_admin", "college_admin");
  const canAssign = hasRole("super_admin", "college_admin", "hod");

  const [tab, setTab] = useState("faculty");
  const [faculty, setFaculty] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [years, setYears] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  // Add Faculty Modal
  const [facOpen, setFacOpen] = useState(false);
  const [facForm, setFacForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    departmentId: "",
    employeeCode: "",
    designation: "Assistant Professor",
    qualification: "M.Tech / Ph.D.",
    joiningDate: new Date().toISOString().slice(0, 10),
    roleSlug: "faculty",
  });

  // Add Subject Modal
  const [subOpen, setSubOpen] = useState(false);
  const [subForm, setSubForm] = useState({
    departmentId: "",
    courseId: "",
    semesterId: "",
    code: "",
    name: "",
    credits: "4",
    subjectType: "theory",
  });

  // Assign Subject Modal
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({
    facultyId: "",
    subjectId: "",
    academicYearId: "",
    section: "A",
  });

  const [saving, setSaving] = useState(false);
  const [modalErr, setModalErr] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [facRes, subRes, assignRes, deptRes, courseRes, yearRes] = await Promise.all([
        fetchFaculty({ limit: 100 }),
        fetchSubjects({ limit: 100 }),
        fetchFacultyAssignments(),
        fetchDepartments({ limit: 100 }),
        fetchCourses({ limit: 100 }),
        fetchAcademicYears(),
      ]);
      setFaculty(facRes?.data?.items || []);
      setSubjects(subRes?.data?.items || []);
      setAssignments(assignRes?.data?.items || []);
      setDepartments(deptRes?.data?.items || []);
      setCourses(courseRes?.data?.items || []);
      setYears(yearRes?.data?.items || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load faculty & subjects.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!subForm.courseId) {
      setSemesters([]);
      return;
    }
    fetchCourseSemesters(subForm.courseId)
      .then((res) => {
        const list = res?.data?.semesters || [];
        setSemesters(list);
        if (list.length > 0) setSubForm((p) => ({ ...p, semesterId: String(list[0].id) }));
      })
      .catch(() => setSemesters([]));
  }, [subForm.courseId]);

  const handleCreateFaculty = async (e) => {
    e.preventDefault();
    setModalErr("");
    setSaving(true);
    try {
      await createFaculty({
        ...facForm,
        departmentId: Number(facForm.departmentId),
      });
      setBanner(`Added faculty ${facForm.firstName} ${facForm.lastName}.`);
      setFacOpen(false);
      await loadData();
    } catch (err) {
      setModalErr(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          "Failed to create faculty."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCreateSubject = async (e) => {
    e.preventDefault();
    setModalErr("");
    setSaving(true);
    try {
      await createSubject({
        ...subForm,
        departmentId: Number(subForm.departmentId),
        courseId: Number(subForm.courseId),
        semesterId: Number(subForm.semesterId),
        credits: Number(subForm.credits),
      });
      setBanner(`Added subject ${subForm.code} — ${subForm.name}.`);
      setSubOpen(false);
      await loadData();
    } catch (err) {
      setModalErr(err.response?.data?.message || "Failed to create subject.");
    } finally {
      setSaving(false);
    }
  };

  const handleAssignSubject = async (e) => {
    e.preventDefault();
    setModalErr("");
    setSaving(true);
    try {
      await assignFacultySubject({
        facultyId: Number(assignForm.facultyId),
        subjectId: Number(assignForm.subjectId),
        academicYearId: Number(assignForm.academicYearId),
        section: assignForm.section,
      });
      setBanner("Subject assigned to faculty.");
      setAssignOpen(false);
      await loadData();
    } catch (err) {
      setModalErr(err.response?.data?.message || "Failed to assign subject.");
    } finally {
      setSaving(false);
    }
  };

  const facultyColumns = [
    {
      key: "employeeCode",
      label: "Emp Code",
      sortable: true,
      render: (r) => <StatusBadge tone="navy">{r.employeeCode}</StatusBadge>,
    },
    {
      key: "fullName",
      label: "Faculty Member",
      sortable: true,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{r.fullName}</p>
          <p className="font-mono text-[11px] text-slate-500">{r.email}</p>
        </div>
      ),
    },
    { key: "departmentCode", label: "Dept", sortable: true },
    { key: "designation", label: "Designation", sortable: true },
    { key: "assignedSubjectsCount", label: "Subjects", sortable: true },
  ];

  const subjectColumns = [
    {
      key: "code",
      label: "Code",
      sortable: true,
      render: (r) => <StatusBadge tone="navy">{r.code}</StatusBadge>,
    },
    { key: "name", label: "Subject Name", sortable: true },
    { key: "courseCode", label: "Course", sortable: true },
    { key: "semesterName", label: "Semester", sortable: true },
    { key: "credits", label: "Credits", sortable: true },
    {
      key: "subjectType",
      label: "Type",
      render: (r) => <StatusBadge tone="info">{r.subjectType}</StatusBadge>,
    },
    ...(isAdmin
      ? [
          {
            key: "actions",
            label: "Actions",
            render: (r) => (
              <Button
                size="sm"
                variant="ghost"
                icon={Trash2}
                className="text-rose-600"
                onClick={async () => {
                  await deleteSubject(r.id);
                  setBanner(`Deleted subject ${r.code}.`);
                  loadData();
                }}
              >
                Delete
              </Button>
            ),
          },
        ]
      : []),
  ];

  const assignmentColumns = [
    { key: "employeeCode", label: "Emp Code", sortable: true },
    { key: "facultyName", label: "Faculty", sortable: true },
    {
      key: "subjectCode",
      label: "Subject",
      sortable: true,
      render: (r) => `${r.subjectCode} — ${r.subjectName}`,
    },
    { key: "courseName", label: "Course", sortable: true },
    { key: "semesterName", label: "Semester", sortable: true },
    { key: "section", label: "Section", render: (r) => <StatusBadge tone="navy">{r.section}</StatusBadge> },
    ...(canAssign
      ? [
          {
            key: "actions",
            label: "Actions",
            render: (r) => (
              <Button
                size="sm"
                variant="ghost"
                icon={Trash2}
                className="text-rose-600"
                onClick={async () => {
                  await removeFacultyAssignment(r.id);
                  setBanner("Assignment removed.");
                  loadData();
                }}
              >
                Remove
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Faculty & Subject Management"
        subtitle="Manage teaching faculty, semester subjects, and class subject allocations."
        badge={`${faculty.length} Faculty • ${subjects.length} Subjects`}
        badgeTone="navy"
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} loading={loading} onClick={loadData}>
              Refresh
            </Button>
            {canAssign && (
              <Button
                variant="outline"
                icon={Link2}
                onClick={() => {
                  const currYear = years.find((y) => y.isCurrent) || years[0];
                  setAssignForm({
                    facultyId: faculty[0]?.id ? String(faculty[0].id) : "",
                    subjectId: subjects[0]?.id ? String(subjects[0].id) : "",
                    academicYearId: currYear?.id ? String(currYear.id) : "",
                    section: "A",
                  });
                  setModalErr("");
                  setAssignOpen(true);
                }}
              >
                Assign Subject
              </Button>
            )}
            {canAssign && (
              <Button
                variant="outline"
                icon={BookOpen}
                onClick={() => {
                  setSubForm((p) => ({
                    ...p,
                    departmentId: departments[0]?.id ? String(departments[0].id) : "",
                    courseId: courses[0]?.id ? String(courses[0].id) : "",
                  }));
                  setModalErr("");
                  setSubOpen(true);
                }}
              >
                Add Subject
              </Button>
            )}
            {isAdmin && (
              <Button
                variant="primary"
                icon={Plus}
                onClick={() => {
                  setFacForm((p) => ({
                    ...p,
                    departmentId: departments[0]?.id ? String(departments[0].id) : "",
                  }));
                  setModalErr("");
                  setFacOpen(true);
                }}
              >
                Add Faculty
              </Button>
            )}
          </>
        }
      />

      {banner && <Alert tone="success" title="Success">{banner}</Alert>}
      {error && <Alert tone="error" title="Error">{error}</Alert>}

      <div className="flex flex-wrap gap-2">
        {[
          { id: "faculty", label: `Faculty (${faculty.length})`, icon: Users },
          { id: "subjects", label: `Subjects (${subjects.length})`, icon: BookOpen },
          { id: "assignments", label: `Allocations (${assignments.length})`, icon: Link2 },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <Button
              key={t.id}
              variant={tab === t.id ? "primary" : "outline"}
              size="sm"
              icon={Icon}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </Button>
          );
        })}
      </div>

      {tab === "faculty" && (
        <DataTable columns={facultyColumns} data={faculty} rowKey="id" loading={loading} />
      )}
      {tab === "subjects" && (
        <DataTable columns={subjectColumns} data={subjects} rowKey="id" loading={loading} />
      )}
      {tab === "assignments" && (
        <DataTable columns={assignmentColumns} data={assignments} rowKey="id" loading={loading} />
      )}

      {/* Add Faculty Modal */}
      <Modal
        open={facOpen}
        onClose={() => setFacOpen(false)}
        title="Add Faculty Member"
        footer={
          <>
            <Button variant="outline" onClick={() => setFacOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={saving} onClick={handleCreateFaculty}>
              Save Faculty
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateFaculty} className="space-y-3">
          {modalErr && <Alert tone="error" title="Error">{modalErr}</Alert>}
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput id="fac-fn" label="First Name" required value={facForm.firstName} onChange={(e) => setFacForm((p) => ({ ...p, firstName: e.target.value }))} />
            <FormInput id="fac-ln" label="Last Name" required value={facForm.lastName} onChange={(e) => setFacForm((p) => ({ ...p, lastName: e.target.value }))} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput id="fac-em" type="email" label="Email" required value={facForm.email} onChange={(e) => setFacForm((p) => ({ ...p, email: e.target.value }))} />
            <FormInput id="fac-pw" type="password" label="Password" required value={facForm.password} onChange={(e) => setFacForm((p) => ({ ...p, password: e.target.value }))} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormSelect id="fac-dept" label="Department" required value={facForm.departmentId} onChange={(e) => setFacForm((p) => ({ ...p, departmentId: e.target.value }))} options={departments.map((d) => ({ value: String(d.id), label: d.name }))} />
            <FormInput id="fac-code" label="Employee Code" required placeholder="FAC-101" value={facForm.employeeCode} onChange={(e) => setFacForm((p) => ({ ...p, employeeCode: e.target.value }))} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput id="fac-des" label="Designation" required value={facForm.designation} onChange={(e) => setFacForm((p) => ({ ...p, designation: e.target.value }))} />
            <FormInput id="fac-jd" type="date" label="Joining Date" required value={facForm.joiningDate} onChange={(e) => setFacForm((p) => ({ ...p, joiningDate: e.target.value }))} />
          </div>
        </form>
      </Modal>

      {/* Add Subject Modal */}
      <Modal
        open={subOpen}
        onClose={() => setSubOpen(false)}
        title="Add Subject"
        footer={
          <>
            <Button variant="outline" onClick={() => setSubOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={saving} onClick={handleCreateSubject}>
              Create Subject
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateSubject} className="space-y-3">
          {modalErr && <Alert tone="error" title="Error">{modalErr}</Alert>}
          <div className="grid gap-3 sm:grid-cols-3">
            <FormSelect id="sub-dept" label="Department" required value={subForm.departmentId} onChange={(e) => setSubForm((p) => ({ ...p, departmentId: e.target.value }))} options={departments.map((d) => ({ value: String(d.id), label: d.code }))} />
            <FormSelect id="sub-course" label="Course" required value={subForm.courseId} onChange={(e) => setSubForm((p) => ({ ...p, courseId: e.target.value }))} options={courses.map((c) => ({ value: String(c.id), label: c.code }))} />
            <FormSelect id="sub-sem" label="Semester" required value={subForm.semesterId} onChange={(e) => setSubForm((p) => ({ ...p, semesterId: e.target.value }))} options={semesters.map((s) => ({ value: String(s.id), label: s.name }))} />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <FormInput id="sub-code" label="Subject Code" required placeholder="CS301" value={subForm.code} onChange={(e) => setSubForm((p) => ({ ...p, code: e.target.value }))} />
            <div className="sm:col-span-2">
              <FormInput id="sub-name" label="Subject Name" required placeholder="Data Structures & Algorithms" value={subForm.name} onChange={(e) => setSubForm((p) => ({ ...p, name: e.target.value }))} />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput id="sub-cred" type="number" step="0.5" label="Credits" value={subForm.credits} onChange={(e) => setSubForm((p) => ({ ...p, credits: e.target.value }))} />
            <FormSelect id="sub-type" label="Type" value={subForm.subjectType} onChange={(e) => setSubForm((p) => ({ ...p, subjectType: e.target.value }))} options={["theory", "practical", "elective", "project"]} />
          </div>
        </form>
      </Modal>

      {/* Assign Subject Modal */}
      <Modal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Assign Subject to Faculty"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={saving} onClick={handleAssignSubject}>
              Assign
            </Button>
          </>
        }
      >
        <form onSubmit={handleAssignSubject} className="space-y-3">
          {modalErr && <Alert tone="error" title="Error">{modalErr}</Alert>}
          <FormSelect id="as-fac" label="Faculty" required value={assignForm.facultyId} onChange={(e) => setAssignForm((p) => ({ ...p, facultyId: e.target.value }))} options={faculty.map((f) => ({ value: String(f.id), label: `${f.fullName} (${f.employeeCode})` }))} />
          <FormSelect id="as-sub" label="Subject" required value={assignForm.subjectId} onChange={(e) => setAssignForm((p) => ({ ...p, subjectId: e.target.value }))} options={subjects.map((s) => ({ value: String(s.id), label: `${s.code} — ${s.name}` }))} />
          <div className="grid gap-3 sm:grid-cols-2">
            <FormSelect id="as-yr" label="Academic Year" required value={assignForm.academicYearId} onChange={(e) => setAssignForm((p) => ({ ...p, academicYearId: e.target.value }))} options={years.map((y) => ({ value: String(y.id), label: y.name }))} />
            <FormInput id="as-sec" label="Section" value={assignForm.section} onChange={(e) => setAssignForm((p) => ({ ...p, section: e.target.value }))} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
