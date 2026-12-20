import { useCallback, useEffect, useState } from "react";
import { Award, ClipboardCheck, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  fetchAcademicYears,
  fetchCourses,
  fetchCourseSemesters,
} from "../../services/adminService";
import {
  createExamination,
  deleteExamination,
  fetchExaminations,
  fetchExamMarks,
  fetchSubjects,
  submitExamMarks,
} from "../../services/erpService";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import DataTable from "../../components/ui/DataTable";
import { FormInput, FormSelect } from "../../components/ui/FormField";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import StatusBadge from "../../components/ui/StatusBadge";

/**
 * Examinations Scheduling & Marks Entry Page (Phase 10).
 */
export default function ExamsResultsPage() {
  const { hasRole } = useAuth();
  const canSchedule = hasRole("super_admin", "college_admin", "hod");
  const canEnterMarks = hasRole("super_admin", "college_admin", "hod", "faculty");

  const [exams, setExams] = useState([]);
  const [courses, setCourses] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [years, setYears] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  // Create exam modal
  const [examOpen, setExamOpen] = useState(false);
  const [examForm, setExamForm] = useState({
    academicYearId: "",
    courseId: "",
    semesterId: "",
    subjectId: "",
    name: "",
    examType: "internal",
    examDate: new Date().toISOString().slice(0, 10),
    startTime: "10:00",
    endTime: "12:00",
    maxMarks: "100",
    passingMarks: "40",
    roomNumber: "Exam Hall 1",
  });

  // Marks sheet modal
  const [marksModal, setMarksModal] = useState(null);
  const [marksDraft, setMarksDraft] = useState({});
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [exRes, cRes, subRes, yRes] = await Promise.all([
        fetchExaminations(),
        fetchCourses({ limit: 100 }),
        fetchSubjects({ limit: 100 }),
        fetchAcademicYears(),
      ]);
      setExams(exRes?.data?.items || []);
      setCourses(cRes?.data?.items || []);
      setSubjects(subRes?.data?.items || []);
      setYears(yRes?.data?.items || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load examinations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!examForm.courseId) return;
    fetchCourseSemesters(examForm.courseId)
      .then((r) => {
        const list = r?.data?.semesters || [];
        setSemesters(list);
        if (list.length > 0) setExamForm((p) => ({ ...p, semesterId: String(list[0].id) }));
      })
      .catch(() => setSemesters([]));
  }, [examForm.courseId]);

  const handleCreateExam = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await createExamination({
        ...examForm,
        academicYearId: Number(examForm.academicYearId),
        courseId: Number(examForm.courseId),
        semesterId: Number(examForm.semesterId),
        subjectId: Number(examForm.subjectId),
        maxMarks: Number(examForm.maxMarks),
        passingMarks: Number(examForm.passingMarks),
      });
      setBanner(`Scheduled "${examForm.name}".`);
      setExamOpen(false);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to schedule exam.");
    } finally {
      setSaving(false);
    }
  };

  const openMarksSheet = async (exam) => {
    setError("");
    try {
      const res = await fetchExamMarks(exam.id);
      const sheet = res?.data;
      setMarksModal(sheet);
      const draft = {};
      for (const row of sheet?.entries || []) {
        draft[row.studentId] =
          row.marksObtained !== null && row.marksObtained !== undefined
            ? String(row.marksObtained)
            : "";
      }
      setMarksDraft(draft);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load marks sheet.");
    }
  };

  const handleSaveMarks = async (e) => {
    e.preventDefault();
    if (!marksModal?.exam) return;
    const entries = Object.entries(marksDraft)
      .filter(([, val]) => val !== "")
      .map(([studentId, val]) => ({
        studentId: Number(studentId),
        marksObtained: Number(val),
      }));

    if (entries.length === 0) {
      setError("Enter marks for at least one student.");
      return;
    }

    setSaving(true);
    try {
      await submitExamMarks(marksModal.exam.id, entries);
      setBanner(`Saved marks for ${entries.length} students.`);
      setMarksModal(null);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save marks.");
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: "name", label: "Examination", sortable: true },
    {
      key: "subjectCode",
      label: "Subject",
      render: (r) => `${r.subjectCode} — ${r.subjectName}`,
    },
    { key: "examDate", label: "Date", sortable: true },
    {
      key: "examType",
      label: "Type",
      render: (r) => <StatusBadge tone="info">{r.examType}</StatusBadge>,
    },
    {
      key: "maxMarks",
      label: "Max / Pass",
      render: (r) => `${r.maxMarks} / ${r.passingMarks}`,
    },
    { key: "marksEnteredCount", label: "Graded", sortable: true },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="flex items-center gap-1.5">
          {canEnterMarks && (
            <Button
              size="sm"
              variant="secondary"
              icon={Award}
              onClick={() => openMarksSheet(r)}
            >
              Marks
            </Button>
          )}
          {hasRole("super_admin", "college_admin") && (
            <Button
              size="sm"
              variant="ghost"
              icon={Trash2}
              className="text-rose-600"
              onClick={async () => {
                await deleteExamination(r.id);
                setBanner("Examination deleted.");
                loadData();
              }}
            >
              Delete
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Examinations & Results"
        subtitle="Schedule exams, enter marks, and automatically compute grades and SGPA/CGPA."
        badge={`${exams.length} Exams`}
        badgeTone="navy"
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} loading={loading} onClick={loadData}>
              Refresh
            </Button>
            {canSchedule && (
              <Button
                variant="primary"
                icon={Plus}
                onClick={() => {
                  const currYr = years.find((y) => y.isCurrent) || years[0];
                  setExamForm((p) => ({
                    ...p,
                    academicYearId: currYr?.id ? String(currYr.id) : "",
                    courseId: courses[0]?.id ? String(courses[0].id) : "",
                    subjectId: subjects[0]?.id ? String(subjects[0].id) : "",
                  }));
                  setExamOpen(true);
                }}
              >
                Schedule Exam
              </Button>
            )}
          </>
        }
      />

      {banner && <Alert tone="success" title="Saved">{banner}</Alert>}
      {error && <Alert tone="error" title="Error">{error}</Alert>}

      <DataTable columns={columns} data={exams} rowKey="id" loading={loading} />

      {/* Schedule Exam Modal */}
      <Modal
        open={examOpen}
        onClose={() => setExamOpen(false)}
        title="Schedule Examination"
        footer={
          <>
            <Button variant="outline" onClick={() => setExamOpen(false)}>Cancel</Button>
            <Button variant="primary" icon={ClipboardCheck} loading={saving} onClick={handleCreateExam}>
              Save Schedule
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateExam} className="space-y-3">
          <FormInput id="ex-name" label="Examination Name" required placeholder="Mid-Semester Exam" value={examForm.name} onChange={(e) => setExamForm((p) => ({ ...p, name: e.target.value }))} />
          <div className="grid gap-3 sm:grid-cols-3">
            <FormSelect id="ex-c" label="Course" value={examForm.courseId} onChange={(e) => setExamForm((p) => ({ ...p, courseId: e.target.value }))} options={courses.map((c) => ({ value: String(c.id), label: c.code }))} />
            <FormSelect id="ex-s" label="Semester" value={examForm.semesterId} onChange={(e) => setExamForm((p) => ({ ...p, semesterId: e.target.value }))} options={semesters.map((s) => ({ value: String(s.id), label: s.name }))} />
            <FormSelect id="ex-sub" label="Subject" value={examForm.subjectId} onChange={(e) => setExamForm((p) => ({ ...p, subjectId: e.target.value }))} options={subjects.map((s) => ({ value: String(s.id), label: s.code }))} />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <FormSelect id="ex-type" label="Type" value={examForm.examType} onChange={(e) => setExamForm((p) => ({ ...p, examType: e.target.value }))} options={["internal", "midterm", "final", "practical"]} />
            <FormInput id="ex-date" type="date" label="Date" value={examForm.examDate} onChange={(e) => setExamForm((p) => ({ ...p, examDate: e.target.value }))} />
            <FormInput id="ex-rm" label="Room" value={examForm.roomNumber} onChange={(e) => setExamForm((p) => ({ ...p, roomNumber: e.target.value }))} />
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <FormInput id="ex-st" type="time" label="Start" value={examForm.startTime} onChange={(e) => setExamForm((p) => ({ ...p, startTime: e.target.value }))} />
            <FormInput id="ex-et" type="time" label="End" value={examForm.endTime} onChange={(e) => setExamForm((p) => ({ ...p, endTime: e.target.value }))} />
            <FormInput id="ex-max" type="number" label="Max Marks" value={examForm.maxMarks} onChange={(e) => setExamForm((p) => ({ ...p, maxMarks: e.target.value }))} />
            <FormInput id="ex-pass" type="number" label="Pass Marks" value={examForm.passingMarks} onChange={(e) => setExamForm((p) => ({ ...p, passingMarks: e.target.value }))} />
          </div>
        </form>
      </Modal>

      {/* Marks Entry Modal */}
      <Modal
        open={Boolean(marksModal)}
        onClose={() => setMarksModal(null)}
        title={`Marks Sheet — ${marksModal?.exam?.name || ""}`}
        subtitle={`${marksModal?.exam?.subjectCode || ""} • Max Marks: ${marksModal?.exam?.max_marks || 100}`}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setMarksModal(null)}>Close</Button>
            <Button variant="primary" loading={saving} onClick={handleSaveMarks}>
              Save Marks
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveMarks} className="space-y-3">
          {marksModal?.entries?.length === 0 ? (
            <p className="text-xs text-slate-500">No active students enrolled in this course &amp; semester.</p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {marksModal?.entries?.map((row) => (
                <div key={row.studentId} className="flex items-center justify-between gap-4 px-4 py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{row.studentName}</p>
                    <p className="font-mono text-[11px] text-slate-400">{row.rollNumber}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    {row.grade && <StatusBadge tone={row.grade === "F" ? "danger" : "success"}>{row.grade}</StatusBadge>}
                    <input
                      type="number"
                      min={0}
                      max={marksModal?.exam?.max_marks || 100}
                      step="0.5"
                      placeholder="Marks"
                      value={marksDraft[row.studentId] ?? ""}
                      onChange={(e) =>
                        setMarksDraft((p) => ({ ...p, [row.studentId]: e.target.value }))
                      }
                      className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}
