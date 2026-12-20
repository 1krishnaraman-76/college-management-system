import { useCallback, useEffect, useState } from "react";
import { BookMarked, BookOpen, Plus, RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { fetchAdminUsers } from "../../services/adminService";
import {
  createBook,
  deleteBook,
  fetchBookIssues,
  fetchBooks,
  issueBook,
  returnBook,
} from "../../services/erpService";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import DataTable from "../../components/ui/DataTable";
import { FormInput, FormSelect } from "../../components/ui/FormField";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import StatusBadge from "../../components/ui/StatusBadge";

/**
 * Library Catalog & Book Circulation Management (Phase 11 — Librarian Portal).
 */
export default function LibraryPage() {
  const { hasRole } = useAuth();
  const isLibrarian = hasRole("super_admin", "college_admin", "librarian");

  const [tab, setTab] = useState("books");
  const [books, setBooks] = useState([]);
  const [issues, setIssues] = useState([]);
  const [users, setUsers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  const [bookOpen, setBookOpen] = useState(false);
  const [bookForm, setBookForm] = useState({
    isbn: "",
    title: "",
    author: "",
    category: "Computer Science",
    totalCopies: "5",
    shelfLocation: "Rack A-1",
  });

  const [issueOpen, setIssueOpen] = useState(false);
  const [issueForm, setIssueForm] = useState({
    bookId: "",
    userId: "",
    dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  });
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [bRes, iRes] = await Promise.all([
        fetchBooks({ limit: 100 }),
        fetchBookIssues(),
      ]);
      setBooks(bRes?.data?.items || []);
      setIssues(iRes?.data?.items || []);

      if (hasRole("super_admin", "college_admin")) {
        const uRes = await fetchAdminUsers({ limit: 100 });
        setUsers(uRes?.data?.items || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load library data.");
    } finally {
      setLoading(false);
    }
  }, [hasRole]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddBook = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await createBook({ ...bookForm, totalCopies: Number(bookForm.totalCopies) });
      setBanner(`Added "${bookForm.title}" to library.`);
      setBookOpen(false);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to add book.");
    } finally {
      setSaving(false);
    }
  };

  const handleIssueBook = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await issueBook({
        bookId: Number(issueForm.bookId),
        userId: Number(issueForm.userId),
        dueDate: issueForm.dueDate,
      });
      setBanner("Book issued successfully.");
      setIssueOpen(false);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to issue book.");
    } finally {
      setSaving(false);
    }
  };

  const bookColumns = [
    { key: "isbn", label: "ISBN", render: (r) => <span className="font-mono text-xs">{r.isbn}</span> },
    { key: "title", label: "Title", sortable: true },
    { key: "author", label: "Author", sortable: true },
    { key: "category", label: "Category", sortable: true },
    {
      key: "availableCopies",
      label: "Available",
      render: (r) => (
        <StatusBadge tone={r.availableCopies > 0 ? "success" : "danger"}>
          {r.availableCopies} / {r.totalCopies}
        </StatusBadge>
      ),
    },
    ...(isLibrarian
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
                  await deleteBook(r.id);
                  setBanner("Book removed.");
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

  const issueColumns = [
    { key: "bookTitle", label: "Book", sortable: true },
    { key: "borrowerName", label: "Borrower", sortable: true },
    { key: "issuedAt", label: "Issued", sortable: true },
    { key: "dueDate", label: "Due Date", sortable: true },
    {
      key: "fineAmount",
      label: "Fine",
      render: (r) => `₹${Number(r.fineAmount || 0).toFixed(2)}`,
    },
    {
      key: "status",
      label: "Status",
      render: (r) => (
        <StatusBadge tone={r.status === "returned" ? "success" : "warning"}>
          {r.status}
        </StatusBadge>
      ),
    },
    ...(isLibrarian
      ? [
          {
            key: "actions",
            label: "Actions",
            render: (r) =>
              r.status !== "returned" && (
                <Button
                  size="sm"
                  variant="outline"
                  icon={RotateCcw}
                  onClick={async () => {
                    await returnBook(r.id);
                    setBanner(`Returned "${r.bookTitle}".`);
                    loadData();
                  }}
                >
                  Return
                </Button>
              ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Library Management"
        subtitle="Manage book inventory, issue/return tracking, and overdue fine calculations."
        badge={`${books.length} Titles`}
        badgeTone="navy"
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} loading={loading} onClick={loadData}>
              Refresh
            </Button>
            {isLibrarian && (
              <Button
                variant="outline"
                icon={BookMarked}
                onClick={() => {
                  setIssueForm((p) => ({
                    ...p,
                    bookId: books[0]?.id ? String(books[0].id) : "",
                    userId: users[0]?.id ? String(users[0].id) : p.userId,
                  }));
                  setIssueOpen(true);
                }}
              >
                Issue Book
              </Button>
            )}
            {isLibrarian && (
              <Button variant="primary" icon={Plus} onClick={() => setBookOpen(true)}>
                Add Book
              </Button>
            )}
          </>
        }
      />

      {banner && <Alert tone="success" title="Success">{banner}</Alert>}
      {error && <Alert tone="error" title="Error">{error}</Alert>}

      <div className="flex gap-2">
        <Button size="sm" variant={tab === "books" ? "primary" : "outline"} icon={BookOpen} onClick={() => setTab("books")}>
          Books Catalog ({books.length})
        </Button>
        <Button size="sm" variant={tab === "issues" ? "primary" : "outline"} icon={BookMarked} onClick={() => setTab("issues")}>
          Issued Records ({issues.length})
        </Button>
      </div>

      {tab === "books" ? (
        <DataTable columns={bookColumns} data={books} rowKey="id" loading={loading} />
      ) : (
        <DataTable columns={issueColumns} data={issues} rowKey="id" loading={loading} />
      )}

      <Modal
        open={bookOpen}
        onClose={() => setBookOpen(false)}
        title="Add Book to Catalog"
        footer={
          <>
            <Button variant="outline" onClick={() => setBookOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={saving} onClick={handleAddBook}>Add Book</Button>
          </>
        }
      >
        <form onSubmit={handleAddBook} className="space-y-3">
          <FormInput id="bk-isbn" label="ISBN" required placeholder="978-0134685991" value={bookForm.isbn} onChange={(e) => setBookForm((p) => ({ ...p, isbn: e.target.value }))} />
          <FormInput id="bk-title" label="Book Title" required value={bookForm.title} onChange={(e) => setBookForm((p) => ({ ...p, title: e.target.value }))} />
          <FormInput id="bk-author" label="Author" required value={bookForm.author} onChange={(e) => setBookForm((p) => ({ ...p, author: e.target.value }))} />
          <div className="grid gap-3 sm:grid-cols-3">
            <FormInput id="bk-cat" label="Category" value={bookForm.category} onChange={(e) => setBookForm((p) => ({ ...p, category: e.target.value }))} />
            <FormInput id="bk-copies" type="number" label="Copies" value={bookForm.totalCopies} onChange={(e) => setBookForm((p) => ({ ...p, totalCopies: e.target.value }))} />
            <FormInput id="bk-shelf" label="Shelf" value={bookForm.shelfLocation} onChange={(e) => setBookForm((p) => ({ ...p, shelfLocation: e.target.value }))} />
          </div>
        </form>
      </Modal>

      <Modal
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        title="Issue Book"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setIssueOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={saving} onClick={handleIssueBook}>Issue</Button>
          </>
        }
      >
        <form onSubmit={handleIssueBook} className="space-y-3">
          <FormSelect
            id="iss-book"
            label="Select Book"
            required
            value={issueForm.bookId}
            onChange={(e) => setIssueForm((p) => ({ ...p, bookId: e.target.value }))}
            options={books.filter((b) => b.availableCopies > 0).map((b) => ({
              value: String(b.id),
              label: `${b.title} (${b.availableCopies} avail)`,
            }))}
          />
          {users.length > 0 ? (
            <FormSelect
              id="iss-user"
              label="Borrower"
              required
              value={issueForm.userId}
              onChange={(e) => setIssueForm((p) => ({ ...p, userId: e.target.value }))}
              options={users.map((u) => ({
                value: String(u.id),
                label: `${u.fullName} (${u.email})`,
              }))}
            />
          ) : (
            <FormInput
              id="iss-uid"
              type="number"
              label="Borrower User ID"
              required
              value={issueForm.userId}
              onChange={(e) => setIssueForm((p) => ({ ...p, userId: e.target.value }))}
            />
          )}
          <FormInput
            id="iss-due"
            type="date"
            label="Return Due Date"
            required
            value={issueForm.dueDate}
            onChange={(e) => setIssueForm((p) => ({ ...p, dueDate: e.target.value }))}
          />
        </form>
      </Modal>
    </div>
  );
}
