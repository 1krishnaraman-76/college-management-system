import { useState } from "react";
import { Plus, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Alert from "../components/ui/Alert";
import Button from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import DataTable from "../components/ui/DataTable";
import Modal from "../components/ui/Modal";
import StatusBadge from "../components/ui/StatusBadge";
import { FormInput, FormSelect, FormTextarea } from "../components/ui/FormField";

const INITIAL_SANDBOX_ITEMS = [
  { id: 1, title: "Sidebar & Mobile Drawer", category: "Layout", priority: "High", status: "Ready" },
  { id: 2, title: "Topbar Quick Search", category: "Navigation", priority: "High", status: "Ready" },
  { id: 3, title: "DataTable Sort & Pagination", category: "Data", priority: "High", status: "Ready" },
  { id: 4, title: "Modal Dialog & FormField", category: "Forms", priority: "Medium", status: "Ready" },
  { id: 5, title: "Recharts Theme Adapter", category: "Analytics", priority: "Medium", status: "Ready" },
  { id: 6, title: "Skeleton Loading States", category: "Feedback", priority: "Low", status: "Ready" },
  { id: 7, title: "Notification Bell Menu", category: "Navigation", priority: "Medium", status: "Ready" },
];

const INITIAL_FORM = {
  title: "",
  category: "",
  priority: "",
  notes: "",
};

/**
 * Interactive Phase 2 UI Component Kit for testing reusable components
 * (DataTable, validated Modal forms, Alerts, Buttons, Skeletons, EmptyState).
 */
export default function ComponentsShowcasePage() {
  const [rows, setRows] = useState(INITIAL_SANDBOX_ITEMS);
  const [tableLoading, setTableLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState(null);

  const validateForm = () => {
    const nextErrors = {};
    if (!form.title.trim() || form.title.trim().length < 3) {
      nextErrors.title = "Item title must be at least 3 characters.";
    }
    if (!form.category) {
      nextErrors.category = "Please choose a category.";
    }
    if (!form.priority) {
      nextErrors.priority = "Please choose a priority level.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleCreate = (event) => {
    event.preventDefault();
    if (!validateForm()) return;

    const newEntry = {
      id: Date.now(),
      title: form.title.trim(),
      category: form.category,
      priority: form.priority,
      status: "Custom",
    };

    setRows((prev) => [newEntry, ...prev]);
    setForm(INITIAL_FORM);
    setErrors({});
    setModalOpen(false);
    setFeedback({
      tone: "success",
      title: "Component item added to table",
      message: `"${newEntry.title}" passed form validation and updated the DataTable.`,
    });
  };

  const handleSimulateLoading = () => {
    setTableLoading(true);
    setTimeout(() => setTableLoading(false), 900);
  };

  const columns = [
    {
      key: "title",
      label: "Component / Feature",
      sortable: true,
      render: (row) => (
        <span className="font-medium text-slate-900 dark:text-white">
          {row.title}
        </span>
      ),
    },
    { key: "category", label: "Category", sortable: true },
    {
      key: "priority",
      label: "Priority",
      sortable: true,
      render: (row) => (
        <StatusBadge
          tone={
            row.priority === "High"
              ? "navy"
              : row.priority === "Medium"
              ? "warning"
              : "neutral"
          }
        >
          {row.priority}
        </StatusBadge>
      ),
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      render: (row) => (
        <StatusBadge tone={row.status === "Custom" ? "navy" : "success"}>
          {row.status}
        </StatusBadge>
      ),
    },
    {
      key: "actions",
      label: "Action",
      render: (row) => (
        <button
          type="button"
          onClick={() => setRows((prev) => prev.filter((item) => item.id !== row.id))}
          aria-label={`Remove ${row.title}`}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Remove
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="UI Component Kit"
        subtitle="Test the reusable design system primitives, validated forms, modals, and tables."
        badge="Interactive Sandbox"
        badgeTone="navy"
        actions={
          <>
            <Button variant="outline" icon={RotateCcw} onClick={() => setRows(INITIAL_SANDBOX_ITEMS)}>
              Reset Table
            </Button>
            <Button variant="primary" icon={Plus} onClick={() => setModalOpen(true)}>
              Test Validated Modal
            </Button>
          </>
        }
      />

      <Alert tone="info" title="Local UI Sandbox Only">
        This page demonstrates validated forms, modals, skeletons, and table sorting/pagination in browser memory.
      </Alert>

      {feedback && (
        <Alert
          tone={feedback.tone}
          title={feedback.title}
          onDismiss={() => setFeedback(null)}
        >
          {feedback.message}
        </Alert>
      )}

      {/* Button Variants Preview */}
      <Card>
        <CardHeader
          title="Button & Badge Primitives"
          subtitle="Consistent action styles across light and dark modes"
          icon={Sparkles}
        />
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button variant="primary">Primary Navy</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="outline" onClick={handleSimulateLoading}>
            Preview Table Skeleton
          </Button>
          <Button variant="outline" onClick={() => setRows([])}>
            Preview Empty State
          </Button>
        </CardContent>
      </Card>

      {/* Reusable DataTable */}
      <DataTable
        columns={columns}
        data={rows}
        loading={tableLoading}
        pageSize={5}
        searchPlaceholder="Filter components by title, category, or status..."
        emptyTitle="Table cleared"
        emptyDescription="Click 'Reset Table' or 'Test Validated Modal' above to populate rows."
      />

      {/* Validated Modal Form */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setErrors({});
        }}
        title="Add Component Entry"
        subtitle="Try submitting empty fields to verify form validation."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setModalOpen(false);
                setErrors({});
              }}
            >
              Cancel
            </Button>
            <Button type="submit" form="ui-sandbox-form" variant="primary">
              Save Entry
            </Button>
          </>
        }
      >
        <form id="ui-sandbox-form" onSubmit={handleCreate} className="space-y-4">
          <FormInput
            id="sandbox-title"
            label="Component or Feature Name"
            required
            placeholder="e.g., Student Attendance Badge"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            error={errors.title}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormSelect
              id="sandbox-category"
              label="Category"
              required
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              options={["Layout", "Navigation", "Data", "Forms", "Analytics", "Feedback"]}
              error={errors.category}
            />

            <FormSelect
              id="sandbox-priority"
              label="Priority"
              required
              value={form.priority}
              onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
              options={["High", "Medium", "Low"]}
              error={errors.priority}
            />
          </div>

          <FormTextarea
            id="sandbox-notes"
            label="Notes (Optional)"
            placeholder="Optional description..."
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
          />
        </form>
      </Modal>
    </div>
  );
}
