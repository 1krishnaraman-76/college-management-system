import { useCallback, useEffect, useState } from "react";
import { Calendar, CalendarCheck2, Plus, RefreshCw, Trash2, Users } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  fetchAcademicYears,
  fetchCourses,
  fetchCourseSemesters,
  fetchDepartments,
} from "../../services/adminService";
import {
  createTimetableSlot,
  deleteTimetableSlot,
  fetchAttendanceSummary,
  fetchFaculty,
  fetchFacultyAttendanceSummary,
  fetchStudents,
  fetchSubjects,
  fetchTimetable,
  markAttendance,
  markFacultyAttendance,
} from "../../services/erpService";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import DataTable from "../../components/ui/DataTable";
import { FormInput, FormSelect } from "../../components/ui/FormField";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import StatusBadge from "../../components/ui/StatusBadge";

/**
 * Student & Teacher Attendance Marking, Percentage Reports & Timetable Builder.
 */
export default function AttendanceTimetablePage() {
  const { hasRole } = useAuth();
  const canMarkStudents = hasRole("super_admin", "college_admin", "hod", "faculty");
  const canMarkTeachers = hasRole("super_admin", "college_admin", "principal", "hod");
  const canEditTimetable = hasRole("super_admin", "college_admin", "hod");

  const [tab, setTab] = useState(canMarkStudents ? "mark" : canMarkTeachers ? "markTeachers" : "timetable");
  const [subjects, setSubjects] = useState([]);
  const [students, setStudents] = useState([]);
  const [years, setYears] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [summary, setSummary] = useState([]);
  const [teacherSummary, setTeacherSummary] = useState([]);
  const [timetable, setTimetable] = useState([]);

  // Student Attendance state
  const [subjectId, setSubjectId] = useState("");
  const [yearId, setYearId] = useState("");
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [statuses, setStatuses] = useState({});

  // Teacher Attendance state
  const [teacherDeptId, setTeacherDeptId] = useState("");
  const [teacherAttDate, setTeacherAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [teacherStatuses, setTeacherStatuses] = useState({});

  // Timetable slot modal
  const [slotOpen, setSlotOpen] = useState(false);
  const [slotForm, setSlotForm] = useState({
    courseId: "",
    semesterId: "",
    subjectId: "",
    facultyId: "",
    academicYearId: "",
    dayOfWeek: "monday",
    startTime: "09:00",
    endTime: "10:00",
    roomNumber: "A-201",
    section: "A",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [subRes, yearRes, courseRes, deptRes, ttRes] = await Promise.all([
        fetchSubjects({ limit: 100 }),
        fetchAcademicYears(),
        fetchCourses({ limit: 100 }),
        fetchDepartments({ limit: 100 }),
        fetchTimetable(),
      ]);
      const subList = subRes?.data?.items || [];
      const yearList = yearRes?.data?.items || [];
      const courseList = courseRes?.data?.items || [];
      setSubjects(subList);
      setYears(yearList);
      setCourses(courseList);
      setDepartments(deptRes?.data?.items || []);
      setTimetable(ttRes?.data?.items || []);

      if (subList.length > 0 && !subjectId) setSubjectId(String(subList[0].id));
      const currYr = yearList.find((y) => y.isCurrent) || yearList[0];
      if (currYr && !yearId) setYearId(String(currYr.id));

      if (canMarkStudents || canMarkTeachers) {
        const [studRes, sumRes, facRes] = await Promise.all([
          fetchStudents({ limit: 100, status: "active" }),
          canMarkStudents ? fetchAttendanceSummary() : Promise.resolve({ data: { items: [] } }),
          fetchFaculty({ limit: 100, status: "active" }),
        ]);
        const studList = studRes?.data?.items || [];
        const facList = facRes?.data?.items || [];
        setStudents(studList);
        setSummary(sumRes?.data?.items || []);
        setFaculty(facList);

        const initStudents = {};
        for (const s of studList) initStudents[s.id] = "present";
        setStatuses(initStudents);

        const initTeachers = {};
        for (const f of facList) initTeachers[f.id] = "present";
        setTeacherStatuses(initTeachers);
      }

      if (canMarkTeachers) {
        const tSumRes = await fetchFacultyAttendanceSummary();
        setTeacherSummary(tSumRes?.data?.items || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load operations data.");
    } finally {
      setLoading(false);
    }
  }, [canMarkStudents, canMarkTeachers]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!slotForm.courseId) return;
    fetchCourseSemesters(slotForm.courseId)
      .then((r) => {
        const list = r?.data?.semesters || [];
        setSemesters(list);
        if (list.length > 0) setSlotForm((p) => ({ ...p, semesterId: String(list[0].id) }));
      })
      .catch(() => setSemesters([]));
  }, [slotForm.courseId]);

  const handleMarkAttendance = async (e) => {
    e.preventDefault();
    setError("");
    setBanner("");
    if (!subjectId || !yearId || students.length === 0) {
      setError("Ensure at least one subject, academic year, and student exist.");
      return;
    }
    setSaving(true);
    try {
      const records = students.map((s) => ({
        studentId: s.id,
        status: statuses[s.id] || "present",
      }));
      await markAttendance({
        subjectId: Number(subjectId),
        academicYearId: Number(yearId),
        attendanceDate: attDate,
        records,
      });
      setBanner(`Student attendance saved for ${records.length} students on ${attDate}.`);
      const sumRes = await fetchAttendanceSummary();
      setSummary(sumRes?.data?.items || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to mark student attendance.");
    } finally {
      setSaving(false);
    }
  };

  const filteredFacultyForDept = teacherDeptId
    ? faculty.filter((f) => String(f.departmentId) === String(teacherDeptId))
    : faculty;

  const handleMarkTeacherAttendance = async (e) => {
    e.preventDefault();
    setError("");
    setBanner("");
    if (filteredFacultyForDept.length === 0) {
      setError("No faculty members found in the selected department.");
      return;
    }
    setSaving(true);
    try {
      const records = filteredFacultyForDept.map((f) => ({
        facultyId: f.id,
        status: teacherStatuses[f.id] || "present",
      }));
      await markFacultyAttendance({
        attendanceDate: teacherAttDate,
        records,
      });
      setBanner(`Teacher attendance saved for ${records.length} faculty members on ${teacherAttDate}.`);
      const tSumRes = await fetchFacultyAttendanceSummary();
      setTeacherSummary(tSumRes?.data?.items || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to mark teacher attendance.");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateSlot = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await createTimetableSlot({
        ...slotForm,
        courseId: Number(slotForm.courseId),
        semesterId: Number(slotForm.semesterId),
        subjectId: Number(slotForm.subjectId),
        facultyId: Number(slotForm.facultyId),
        academicYearId: Number(slotForm.academicYearId),
      });
      setBanner("Timetable slot added.");
      setSlotOpen(false);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create timetable slot.");
    } finally {
      setSaving(false);
    }
  };

  const summaryColumns = [
    { key: "rollNumber", label: "Roll No", sortable: true },
    { key: "studentName", label: "Student", sortable: true },
    { key: "courseCode", label: "Course", sortable: true },
    { key: "attendedClasses", label: "Attended", sortable: true },
    { key: "totalClasses", label: "Total", sortable: true },
    {
      key: "percentage",
      label: "Percentage",
      sortable: true,
      render: (r) => (
        <StatusBadge tone={Number(r.percentage) >= 75 ? "success" : "danger"}>
          {r.percentage}%
        </StatusBadge>
      ),
    },
  ];

  const teacherSummaryColumns = [
    { key: "employeeCode", label: "Emp Code", sortable: true },
    { key: "facultyName", label: "Teacher", sortable: true },
    { key: "departmentCode", label: "Department", sortable: true },
    { key: "designation", label: "Designation", sortable: true },
    { key: "presentDays", label: "Present Days", sortable: true },
    { key: "totalDays", label: "Total Marked", sortable: true },
    {
      key: "percentage",
      label: "Attendance %",
      sortable: true,
      render: (r) => (
        <StatusBadge tone={Number(r.percentage) >= 75 ? "success" : "warning"}>
          {r.percentage}%
        </StatusBadge>
      ),
    },
  ];

  const ttColumns = [
    {
      key: "dayOfWeek",
      label: "Day",
      sortable: true,
      render: (r) => <span className="font-semibold capitalize">{r.dayOfWeek}</span>,
    },
    {
      key: "startTime",
      label: "Time",
      render: (r) => `${r.startTime} – ${r.endTime}`,
    },
    {
      key: "subjectCode",
      label: "Subject",
      render: (r) => `${r.subjectCode} — ${r.subjectName}`,
    },
    { key: "courseCode", label: "Course", sortable: true },
    { key: "semesterName", label: "Semester" },
    { key: "facultyName", label: "Faculty" },
    { key: "roomNumber", label: "Room" },
    ...(canEditTimetable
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
                  await deleteTimetableSlot(r.id);
                  setBanner("Timetable slot deleted.");
                  loadAll();
                }}
              >
                Delete
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance & Timetable"
        subtitle="Mark student and department-wise teacher attendance, track percentages, and manage schedules."
        badge="Academic Operations"
        badgeTone="navy"
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} loading={loading} onClick={loadAll}>
              Refresh
            </Button>
            {canEditTimetable && (
              <Button
                variant="primary"
                icon={Plus}
                onClick={() => {
                  const currYr = years.find((y) => y.isCurrent) || years[0];
                  setSlotForm((p) => ({
                    ...p,
                    courseId: courses[0]?.id ? String(courses[0].id) : "",
                    subjectId: subjects[0]?.id ? String(subjects[0].id) : "",
                    facultyId: faculty[0]?.id ? String(faculty[0].id) : "",
                    academicYearId: currYr?.id ? String(currYr.id) : "",
                  }));
                  setSlotOpen(true);
                }}
              >
                Add Timetable Slot
              </Button>
            )}
          </>
        }
      />

      {banner && <Alert tone="success" title="Saved">{banner}</Alert>}
      {error && <Alert tone="error" title="Error">{error}</Alert>}

      <div className="flex flex-wrap gap-2">
        {canMarkStudents && (
          <Button
            size="sm"
            variant={tab === "mark" ? "primary" : "outline"}
            icon={CalendarCheck2}
            onClick={() => setTab("mark")}
          >
            Student Attendance
          </Button>
        )}
        {canMarkStudents && (
          <Button
            size="sm"
            variant={tab === "summary" ? "primary" : "outline"}
            icon={CalendarCheck2}
            onClick={() => setTab("summary")}
          >
            Student % Report
          </Button>
        )}
        {canMarkTeachers && (
          <Button
            size="sm"
            variant={tab === "markTeachers" ? "primary" : "outline"}
            icon={Users}
            onClick={() => setTab("markTeachers")}
          >
            Teacher Attendance
          </Button>
        )}
        {canMarkTeachers && (
          <Button
            size="sm"
            variant={tab === "teacherSummary" ? "primary" : "outline"}
            icon={Users}
            onClick={() => setTab("teacherSummary")}
          >
            Teacher % Report
          </Button>
        )}
        <Button
          size="sm"
          variant={tab === "timetable" ? "primary" : "outline"}
          icon={Calendar}
          onClick={() => setTab("timetable")}
        >
          Weekly Timetable ({timetable.length})
        </Button>
      </div>

      {/* Student Attendance Register */}
      {tab === "mark" && canMarkStudents && (
        <Card>
          <CardHeader title="Daily Student Attendance Register" subtitle="Select subject and date, then mark students" />
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <FormSelect
                id="att-sub"
                label="Subject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                options={subjects.map((s) => ({ value: String(s.id), label: `${s.code} — ${s.name}` }))}
              />
              <FormSelect
                id="att-yr"
                label="Academic Year"
                value={yearId}
                onChange={(e) => setYearId(e.target.value)}
                options={years.map((y) => ({ value: String(y.id), label: y.name }))}
              />
              <FormInput
                id="att-date"
                type="date"
                label="Attendance Date"
                value={attDate}
                onChange={(e) => setAttDate(e.target.value)}
              />
            </div>

            {students.length === 0 ? (
              <p className="text-xs text-slate-500">No active students found to mark.</p>
            ) : (
              <form onSubmit={handleMarkAttendance} className="space-y-3">
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {students.map((st) => (
                    <div
                      key={st.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {st.fullName}
                        </span>
                        <span className="ml-2 font-mono text-slate-400">({st.rollNumber})</span>
                      </div>
                      <div className="flex gap-1.5">
                        {["present", "absent", "late", "excused"].map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setStatuses((p) => ({ ...p, [st.id]: opt }))}
                            className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition ${
                              statuses[st.id] === opt
                                ? opt === "present"
                                  ? "bg-emerald-600 text-white"
                                  : opt === "absent"
                                  ? "bg-rose-600 text-white"
                                  : "bg-amber-500 text-white"
                                : "border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex justify-end">
                  <Button type="submit" variant="primary" loading={saving}>
                    Save Student Attendance
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "summary" && canMarkStudents && (
        <DataTable columns={summaryColumns} data={summary} rowKey="studentId" loading={loading} />
      )}

      {/* Teacher Attendance Register (Department-wise) */}
      {tab === "markTeachers" && canMarkTeachers && (
        <Card>
          <CardHeader
            title="Daily Teacher Attendance Register"
            subtitle="Filter by department and mark daily attendance for faculty members"
            icon={Users}
          />
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <FormSelect
                id="t-dept"
                label="Filter by Department"
                placeholder="All Departments"
                value={teacherDeptId}
                onChange={(e) => setTeacherDeptId(e.target.value)}
                options={departments.map((d) => ({
                  value: String(d.id),
                  label: `${d.code} — ${d.name}`,
                }))}
              />
              <FormInput
                id="t-date"
                type="date"
                label="Attendance Date"
                value={teacherAttDate}
                onChange={(e) => setTeacherAttDate(e.target.value)}
              />
            </div>

            {filteredFacultyForDept.length === 0 ? (
              <p className="text-xs text-slate-500">
                No active teachers found in this department. Add teachers in Faculty &amp; Subjects.
              </p>
            ) : (
              <form onSubmit={handleMarkTeacherAttendance} className="space-y-3">
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {filteredFacultyForDept.map((fac) => (
                    <div
                      key={fac.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {fac.fullName}
                        </span>
                        <span className="ml-2 font-mono text-slate-400">
                          ({fac.employeeCode} • {fac.departmentCode})
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { val: "present", label: "Present" },
                          { val: "absent", label: "Absent" },
                          { val: "late", label: "Late" },
                          { val: "half_day", label: "Half Day" },
                          { val: "on_leave", label: "On Leave" },
                        ].map((opt) => (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() =>
                              setTeacherStatuses((p) => ({ ...p, [fac.id]: opt.val }))
                            }
                            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                              teacherStatuses[fac.id] === opt.val
                                ? opt.val === "present"
                                  ? "bg-emerald-600 text-white"
                                  : opt.val === "absent"
                                  ? "bg-rose-600 text-white"
                                  : "bg-amber-500 text-white"
                                : "border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex justify-end">
                  <Button type="submit" variant="primary" loading={saving}>
                    Save Teacher Attendance
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "teacherSummary" && canMarkTeachers && (
        <DataTable
          columns={teacherSummaryColumns}
          data={teacherSummary}
          rowKey="facultyId"
          loading={loading}
          searchPlaceholder="Search teacher by name, code, or department..."
        />
      )}

      {tab === "timetable" && (
        <DataTable columns={ttColumns} data={timetable} rowKey="id" loading={loading} />
      )}

      <Modal
        open={slotOpen}
        onClose={() => setSlotOpen(false)}
        title="Add Timetable Slot"
        footer={
          <>
            <Button variant="outline" onClick={() => setSlotOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={saving} onClick={handleCreateSlot}>
              Save Slot
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateSlot} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormSelect id="tt-c" label="Course" value={slotForm.courseId} onChange={(e) => setSlotForm((p) => ({ ...p, courseId: e.target.value }))} options={courses.map((c) => ({ value: String(c.id), label: c.name }))} />
            <FormSelect id="tt-s" label="Semester" value={slotForm.semesterId} onChange={(e) => setSlotForm((p) => ({ ...p, semesterId: e.target.value }))} options={semesters.map((s) => ({ value: String(s.id), label: s.name }))} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormSelect id="tt-sub" label="Subject" value={slotForm.subjectId} onChange={(e) => setSlotForm((p) => ({ ...p, subjectId: e.target.value }))} options={subjects.map((s) => ({ value: String(s.id), label: `${s.code} — ${s.name}` }))} />
            <FormSelect id="tt-fac" label="Faculty" value={slotForm.facultyId} onChange={(e) => setSlotForm((p) => ({ ...p, facultyId: e.target.value }))} options={faculty.map((f) => ({ value: String(f.id), label: f.fullName }))} />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <FormSelect id="tt-day" label="Day" value={slotForm.dayOfWeek} onChange={(e) => setSlotForm((p) => ({ ...p, dayOfWeek: e.target.value }))} options={["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]} />
            <FormInput id="tt-st" type="time" label="Start Time" value={slotForm.startTime} onChange={(e) => setSlotForm((p) => ({ ...p, startTime: e.target.value }))} />
            <FormInput id="tt-et" type="time" label="End Time" value={slotForm.endTime} onChange={(e) => setSlotForm((p) => ({ ...p, endTime: e.target.value }))} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput id="tt-rm" label="Room Number" value={slotForm.roomNumber} onChange={(e) => setSlotForm((p) => ({ ...p, roomNumber: e.target.value }))} />
            <FormInput id="tt-sec" label="Section" value={slotForm.section} onChange={(e) => setSlotForm((p) => ({ ...p, section: e.target.value }))} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
