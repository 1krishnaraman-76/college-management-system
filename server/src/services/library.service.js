import { query, withTransaction } from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";
import { recordAuditLog } from "./audit.service.js";

export async function listBooks(queryParams = {}) {
  const { page, limit, offset, search, sortColumn, sortOrder } = parsePagination(
    queryParams,
    {
      allowedSortColumns: { id: "id", title: "title", author: "author", category: "category" },
      defaultSortBy: "title",
      defaultSortOrder: "ASC",
    }
  );

  const conditions = [];
  const params = [];
  if (search) {
    conditions.push("(isbn LIKE ? OR title LIKE ? OR author LIKE ? OR category LIKE ?)");
    const p = `%${search}%`;
    params.push(p, p, p, p);
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [countRow] = await query(
    `SELECT COUNT(*) AS total FROM books ${whereClause}`,
    params
  );

  const items = await query(
    `SELECT
       id, isbn, title, author, publisher, category,
       total_copies AS totalCopies, available_copies AS availableCopies,
       shelf_location AS shelfLocation, created_at AS createdAt
     FROM books
     ${whereClause}
     ORDER BY ${sortColumn} ${sortOrder}
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return {
    items,
    pagination: buildPaginationMeta({ total: countRow?.total || 0, page, limit }),
  };
}

export async function createBook(payload, actorUserId, ctx) {
  const result = await query(
    `INSERT INTO books (isbn, title, author, publisher, category, total_copies, available_copies, shelf_location)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      payload.isbn,
      payload.title,
      payload.author,
      payload.publisher || null,
      payload.category || null,
      payload.totalCopies,
      payload.totalCopies,
      payload.shelfLocation || null,
    ]
  );

  await recordAuditLog({
    userId: actorUserId,
    action: "BOOK_ADDED",
    entityType: "book",
    entityId: result.insertId,
    ...ctx,
    details: { isbn: payload.isbn, title: payload.title },
  });

  const [book] = await query(`SELECT * FROM books WHERE id = ?`, [result.insertId]);
  return book;
}

export async function deleteBook(id, actorUserId, ctx) {
  await query(`DELETE FROM books WHERE id = ?`, [id]);
  await recordAuditLog({
    userId: actorUserId,
    action: "BOOK_DELETED",
    entityType: "book",
    entityId: id,
    ...ctx,
  });
}

export async function listBookIssues({ userId } = {}) {
  const conditions = [];
  const params = [];
  if (userId) {
    conditions.push("bi.user_id = ?");
    params.push(Number(userId));
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  return query(
    `SELECT
       bi.id,
       bi.book_id AS bookId,
       b.isbn,
       b.title AS bookTitle,
       b.author,
       bi.user_id AS userId,
       CONCAT_WS(' ', u.first_name, u.last_name) AS borrowerName,
       u.email AS borrowerEmail,
       DATE_FORMAT(bi.issued_at, '%Y-%m-%d') AS issuedAt,
       DATE_FORMAT(bi.due_date, '%Y-%m-%d') AS dueDate,
       DATE_FORMAT(bi.returned_at, '%Y-%m-%d') AS returnedAt,
       bi.fine_amount AS fineAmount,
       bi.status
     FROM book_issues bi
     INNER JOIN books b ON b.id = bi.book_id
     INNER JOIN users u ON u.id = bi.user_id
     ${whereClause}
     ORDER BY bi.issued_at DESC, bi.id DESC
     LIMIT 100`,
    params
  );
}

export async function issueBook({ bookId, userId, dueDate, actorUserId, ctx }) {
  const issueId = await withTransaction(async (conn) => {
    const [books] = await conn.execute(
      `SELECT id, title, available_copies FROM books WHERE id = ? LIMIT 1 FOR UPDATE`,
      [bookId]
    );
    if (books.length === 0) {
      throw new AppError(404, "Book not found.");
    }
    if (Number(books[0].available_copies) < 1) {
      throw new AppError(400, "No copies of this book are currently available.");
    }

    await conn.execute(
      `UPDATE books SET available_copies = available_copies - 1 WHERE id = ?`,
      [bookId]
    );

    const today = new Date().toISOString().slice(0, 10);
    const [res] = await conn.execute(
      `INSERT INTO book_issues (book_id, user_id, issued_by_user_id, issued_at, due_date, status)
       VALUES (?, ?, ?, ?, ?, 'issued')`,
      [bookId, userId, actorUserId, today, dueDate]
    );

    await recordAuditLog({
      userId: actorUserId,
      action: "BOOK_ISSUED",
      entityType: "book_issue",
      entityId: res.insertId,
      ...ctx,
      details: { bookId, userId, dueDate },
      connection: conn,
      throwOnError: true,
    });

    return res.insertId;
  });

  const rows = await listBookIssues();
  return rows.find((r) => Number(r.id) === Number(issueId));
}

export async function returnBook(issueId, actorUserId, ctx) {
  await withTransaction(async (conn) => {
    const [issues] = await conn.execute(
      `SELECT id, book_id, due_date, status FROM book_issues WHERE id = ? LIMIT 1 FOR UPDATE`,
      [issueId]
    );
    if (issues.length === 0) {
      throw new AppError(404, "Book issue record not found.");
    }
    const issue = issues[0];
    if (issue.status === "returned") {
      throw new AppError(400, "This book has already been returned.");
    }

    const today = new Date();
    const due = new Date(issue.due_date);
    const daysLate = Math.max(
      0,
      Math.floor((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24))
    );
    const fineAmount = daysLate * 10; // INR 10/day late fine

    await conn.execute(
      `UPDATE book_issues
       SET returned_at = ?, fine_amount = ?, status = 'returned'
       WHERE id = ?`,
      [today.toISOString().slice(0, 10), fineAmount, issueId]
    );

    await conn.execute(
      `UPDATE books SET available_copies = LEAST(total_copies, available_copies + 1) WHERE id = ?`,
      [issue.book_id]
    );

    await recordAuditLog({
      userId: actorUserId,
      action: "BOOK_RETURNED",
      entityType: "book_issue",
      entityId: issueId,
      ...ctx,
      details: { fineAmount, daysLate },
      connection: conn,
      throwOnError: true,
    });
  });

  const rows = await listBookIssues();
  return rows.find((r) => Number(r.id) === Number(issueId));
}
