import { useCallback, useEffect, useState } from "react";
import { BookOpen, ClipboardCheck, FileText, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { fetchAcademicYears } from "../../services/adminService";
import {
  createAssignment,
  createStudyMaterial,
  deleteStudyMaterial,
  fetchAssignments,
  fetchStudyMaterials,
  fetchSubjects,
  fetchSubmissions,
  gradeSubmission,
} from "../../services/erpService";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import DataTable from "../../components/ui/DataTable";
import { FormInput, FormSelect, FormTextarea } from "../../components/ui/FormField";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import StatusBadge from "../../components/ui/StatusBadge";

/**
 * Assignments, Submissions Grading & Study Materials Page (Phase 12).
 */
export default function LearningPortalPage() {
  const { hasRole } = useAuth();
  const canPublish = hasRole("super_admin", "college_admin", "hod", "faculty");

  const [tab, setTab] = useState("assignments");
  const [assignments, setAssignments] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [years, setYears] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  const [assignOpen, setAssignOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({
    subjectId: "",
    academicYearId: "",
    title: "",
    description: "",
    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10) + " 23:59:00",
    maxScore: "100",
  });

  const [matOpen, setMatOpen] = useState(false);
  const [matForm, setMatForm] = useState({
    subjectId: "",
    title: "",
    description: "",
    fileUrl: "",
    fileType: "PDF",
  });

  const [subsModal, setSubsModal] = useState(null);
  const [gradeDraft, setGradeDraft] = useState({});
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [aRes, mRes, sRes, yRes] = await Promise.all([
        fetchAssignments(),
        fetchStudyMaterials(),
        fetchSubjects({ limit: 100 }),
        fetchAcademicYears(),
      ]);
      setAssignments(aRes?.data?.items || []);
      setMaterials(mRes?.data?.items || []);
      setSubjects(sRes?.data?.items || []);
      setYears(yRes?.data?.items || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load learning resources.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateAssignment = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createAssignment({
        ...assignForm,
        subjectId: Number(assignForm.subjectId),
        academicYearId: Number(assignForm.academicYearId),
        maxScore: Number(assignForm.maxScore),
      });
      setBanner(`Published assignment "${assignForm.title}".`);
      setAssignOpen(false);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create assignment.");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateMaterial = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createStudyMaterial({
        ...matForm,
        subjectId: Number(matForm.subjectId),
      });
      setBanner(`Uploaded study material "${matForm.title}".`);
      setMatOpen(false);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to upload study material.");
    } finally {
      setSaving(false);
    }
  };

  const openSubmissions = async (assignment) => {
    const res = await fetchSubmissions(assignment.id);
    setSubsModal({ assignment, submissions: res?.data?.items || [] });
  };

  const assignColumns = [
    { key: "title", label: "Assignment", sortable: true },
    { key: "subjectCode", label: "Subject", render: (r) => `${r.subjectCode} — ${r.subjectName}` },
    { key: "facultyName", label: "Faculty" },
    { key: "maxScore", label: "Max Score" },
    { key: "submissionsCount", label: "Submissions" },
    ...(canPublish
      ? [
          {
            key: "actions",
            label: "Actions",
            render: (r) => (
              <Button size="sm" variant="outline" icon={ClipboardCheck} onClick={() => openSubmissions(r)}>
                Review
              </Button>
            ),
          },
        ]
      : []),
  ];

  const matColumns = [
    { key: "title", label: "Title", sortable: true },
    { key: "subjectCode", label: "Subject", render: (r) => `${r.subjectCode} — ${r.subjectName}` },
    { key: "fileType", label: "Format", render: (r) => <StatusBadge tone="info">{r.fileType}</StatusBadge> },
    {
      key: "fileUrl",
      label: "Resource",
      render: (r) => (
        <a href={r.fileUrl} target="_blank" rel="noreferrer" className="text-xs font-medium text-blue-700 underline dark:text-blue-400">
          Open Link
        </a>
      ),
    },
    ...(canPublish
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
                  await deleteStudyMaterial(r.id);
                  setBanner("Material removed.");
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assignments & Study Materials"
        subtitle="Publish coursework, review student submissions, and share lecture notes."
        badge="LMS Module"
        badgeTone="navy"
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} loading={loading} onClick={loadData}>Refresh</Button>
            {canPublish && (
              <Button
                variant="outline"
                icon={BookOpen}
                onClick={() => {
                  setMatForm((p) => ({ ...p, subjectId: subjects[0]?.id ? String(subjects[0].id) : "" }));
                  setMatOpen(true);
                }}
              >
                Upload Material
              </Button>
            )}
            {canPublish && (
              <Button
                variant="primary"
                icon={Plus}
                onClick={() => {
                  const currYr = years.find((y) => y.isCurrent) || years[0];
                  setAssignForm((p) => ({
                    ...p,
                    subjectId: subjects[0]?.id ? String(subjects[0].id) : "",
                    academicYearId: currYr ? String(currYr.id) : "",
                  }));
                  setAssignOpen(true);
                }}
              >
                New Assignment
              </Button>
            )}
          </>
        }
      />

      {banner && <Alert tone="success" title="Saved">{banner}</Alert>}
      {error && <Alert tone="error" title="Error">{error}</Alert>}

      <div className="flex gap-2">
        <Button size="sm" variant={tab === "assignments" ? "primary" : "outline"} icon={FileText} onClick={() => setTab("assignments")}>
          Assignments ({assignments.length})
        </Button>
        <Button size="sm" variant={tab === "materials" ? "primary" : "outline"} icon={BookOpen} onClick={() => setTab("materials")}>
          Study Materials ({materials.length})
        </Button>
      </div>

      {tab === "assignments" ? (
        <DataTable columns={assignColumns} data={assignments} rowKey="id" loading={loading} />
      ) : (
        <DataTable columns={matColumns} data={materials} rowKey="id" loading={loading} />
      )}

      <Modal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Publish Assignment"
        footer={
          <>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={saving} onClick={handleCreateAssignment}>Publish</Button>
          </>
        }
      >
        <form onSubmit={handleCreateAssignment} className="space-y-3">
          <FormSelect id="asg-sub" label="Subject" value={assignForm.subjectId} onChange={(e) => setAssignForm((p) => ({ ...p, subjectId: e.target.value }))} options={subjects.map((s) => ({ value: String(s.id), label: `${s.code} — ${s.name}` }))} />
          <FormInput id="asg-title" label="Assignment Title" required value={assignForm.title} onChange={(e) => setAssignForm((p) => ({ ...p, title: e.target.value }))} />
          <FormTextarea id="asg-desc" label="Instructions" value={assignForm.description} onChange={(e) => setAssignForm((p) => ({ ...p, description: e.target.value }))} />
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput id="asg-due" label="Due Date (YYYY-MM-DD HH:MM:SS)" value={assignForm.dueDate} onChange={(e) => setAssignForm((p) => ({ ...p, dueDate: e.target.value }))} />
            <FormInput id="asg-max" type="number" label="Max Score" value={assignForm.maxScore} onChange={(e) => setAssignForm((p) => ({ ...p, maxScore: e.target.value }))} />
          </div>
        </form>
      </Modal>

      <Modal
        open={matOpen}
        onClose={() => setMatOpen(false)}
        title="Upload Study Material"
        footer={
          <>
            <Button variant="outline" onClick={() => setMatOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={saving} onClick={handleCreateMaterial}>Upload</Button>
          </>
        }
      >
        <form onSubmit={handleCreateMaterial} className="space-y-3">
          <FormSelect id="mat-sub" label="Subject" value={matForm.subjectId} onChange={(e) => setMatForm((p) => ({ ...p, subjectId: e.target.value }))} options={subjects.map((s) => ({ value: String(s.id), label: `${s.code} — ${s.name}` }))} />
          <FormInput id="mat-title" label="Title" required value={matForm.title} onChange={(e) => setMatForm((p) => ({ ...p, title: e.target.value }))} />
          <FormInput id="mat-url" label="Document / Slide URL" required placeholder="https://..." value={matForm.fileUrl} onChange={(e) => setMatForm((p) => ({ ...p, fileUrl: e.target.value }))} />
          <FormInput id="mat-type" label="File Type" value={matForm.fileType} onChange={(e) => setMatForm((p) => ({ ...p, fileType: e.target.value }))} />
        </form>
      </Modal>

      <Modal
        open={Boolean(subsModal)}
        onClose={() => setSubsModal(null)}
        title={`Submissions — ${subsModal?.assignment?.title || ""}`}
        size="lg"
      >
        <div className="space-y-3">
          {subsModal?.submissions?.length === 0 ? (
            <p className="text-xs text-slate-500">No student submissions yet.</p>
          ) : (
            subsModal?.submissions?.map((sub) => (
              <div key={sub.id} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{sub.studentName} ({sub.rollNumber})</span>
                  <StatusBadge tone={sub.score !== null ? "success" : "warning"}>
                    {sub.score !== null ? `Score: ${sub.score}` : "Needs Review"}
                  </StatusBadge>
                </div>
                <p className="mt-1 text-slate-600 dark:text-slate-300">{sub.submissionText}</p>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="number"
                    placeholder="Score"
                    value={gradeDraft[sub.id] ?? (sub.score ?? "")}
                    onChange={(e) => setGradeDraft((p) => ({ ...p, [sub.id]: e.target.value }))}
                    className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={async () => {
                      await gradeSubmission(sub.id, { score: Number(gradeDraft[sub.id] || 0) });
                      setBanner(`Graded ${sub.studentName}.`);
                      await openSubmissions(subsModal.assignment);
                    }}
                  >
                    Save Grade
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
}
