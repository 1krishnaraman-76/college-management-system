import PDFDocument from "pdfkit";
import { query, withTransaction } from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";
import { recordAuditLog } from "./audit.service.js";

const FEE_SORT_COLUMNS = {
  id: "f.id",
  dueDate: "f.due_date",
  amountDue: "f.amount_due",
  status: "f.status",
};

export async function listFees(queryParams) {
  const { page, limit, offset, search, sortColumn, sortOrder } = parsePagination(
    queryParams,
    {
      allowedSortColumns: FEE_SORT_COLUMNS,
      defaultSortBy: "dueDate",
      defaultSortOrder: "ASC",
    }
  );

  const conditions = [];
  const params = [];

  if (queryParams.status) {
    conditions.push("f.status = ?");
    params.push(queryParams.status);
  }
  if (queryParams.studentId) {
    conditions.push("f.student_id = ?");
    params.push(Number(queryParams.studentId));
  }
  if (search) {
    conditions.push(
      "(f.fee_title LIKE ? OR st.roll_number LIKE ? OR u.first_name LIKE ? OR u.last_name LIKE ?)"
    );
    const p = `%${search}%`;
    params.push(p, p, p, p);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [countRow] = await query(
    `SELECT COUNT(*) AS total
     FROM fees f
     INNER JOIN students st ON st.id = f.student_id
     INNER JOIN users u ON u.id = st.user_id
     ${whereClause}`,
    params
  );

  const items = await query(
    `SELECT
       f.id,
       f.student_id AS studentId,
       st.roll_number AS rollNumber,
       CONCAT_WS(' ', u.first_name, u.last_name) AS studentName,
       u.email AS studentEmail,
       f.academic_year_id AS academicYearId,
       ay.name AS academicYearName,
       f.semester_id AS semesterId,
       sem.name AS semesterName,
       f.fee_title AS feeTitle,
       f.amount_due AS amountDue,
       COALESCE((SELECT SUM(p.amount_paid) FROM payments p WHERE p.fee_id = f.id AND p.payment_status = 'completed'), 0) AS amountPaid,
       DATE_FORMAT(f.due_date, '%Y-%m-%d') AS dueDate,
       f.status
     FROM fees f
     INNER JOIN students st ON st.id = f.student_id
     INNER JOIN users u ON u.id = st.user_id
     INNER JOIN academic_years ay ON ay.id = f.academic_year_id
     INNER JOIN semesters sem ON sem.id = f.semester_id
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

export async function createFeeRecord(payload, actorUserId, ctx) {
  const result = await query(
    `INSERT INTO fees (student_id, academic_year_id, semester_id, fee_title, amount_due, due_date, status)
     VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
    [
      payload.studentId,
      payload.academicYearId,
      payload.semesterId,
      payload.feeTitle,
      payload.amountDue,
      payload.dueDate,
    ]
  );

  await recordAuditLog({
    userId: actorUserId,
    action: "FEE_CREATED",
    entityType: "fee",
    entityId: result.insertId,
    ...ctx,
    details: payload,
  });

  const [created] = await listFees({ limit: 100 }).then((r) =>
    r.items.filter((i) => Number(i.id) === Number(result.insertId))
  );
  return created;
}

export async function listPayments({ studentId } = {}) {
  const conditions = [];
  const params = [];
  if (studentId) {
    conditions.push("p.student_id = ?");
    params.push(Number(studentId));
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  return query(
    `SELECT
       p.id,
       p.fee_id AS feeId,
       p.student_id AS studentId,
       st.roll_number AS rollNumber,
       CONCAT_WS(' ', u.first_name, u.last_name) AS studentName,
       f.fee_title AS feeTitle,
       p.receipt_number AS receiptNumber,
       p.amount_paid AS amountPaid,
       p.payment_method AS paymentMethod,
       p.transaction_reference AS transactionReference,
       p.payment_status AS paymentStatus,
       p.paid_at AS paidAt
     FROM payments p
     INNER JOIN fees f ON f.id = p.fee_id
     INNER JOIN students st ON st.id = p.student_id
     INNER JOIN users u ON u.id = st.user_id
     ${whereClause}
     ORDER BY p.paid_at DESC, p.id DESC
     LIMIT 100`,
    params
  );
}

export async function recordFeePayment({
  feeId,
  amountPaid,
  paymentMethod,
  transactionReference = null,
  actorUserId,
  ctx,
}) {
  const paymentId = await withTransaction(async (conn) => {
    const [feeRows] = await conn.execute(
      `SELECT id, student_id, amount_due, status FROM fees WHERE id = ? LIMIT 1 FOR UPDATE`,
      [feeId]
    );
    if (feeRows.length === 0) {
      throw new AppError(404, "Fee record not found.");
    }
    const fee = feeRows[0];

    const [paidRows] = await conn.execute(
      `SELECT COALESCE(SUM(amount_paid), 0) AS totalPaid
       FROM payments WHERE fee_id = ? AND payment_status = 'completed'`,
      [feeId]
    );
    const alreadyPaid = Number(paidRows[0]?.totalPaid || 0);
    const remaining = Number(fee.amount_due) - alreadyPaid;

    if (remaining <= 0) {
      throw new AppError(400, "This fee has already been fully paid.");
    }
    if (Number(amountPaid) > remaining + 0.01) {
      throw new AppError(
        400,
        `Payment amount (${amountPaid}) exceeds remaining balance (${remaining.toFixed(2)}).`
      );
    }

    const receiptNumber = `RCP-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${Math.floor(
      1000 + Math.random() * 9000
    )}`;

    const [payRes] = await conn.execute(
      `INSERT INTO payments (
         fee_id, student_id, receipt_number, amount_paid,
         payment_method, transaction_reference, payment_status, recorded_by_user_id
       ) VALUES (?, ?, ?, ?, ?, ?, 'completed', ?)`,
      [
        feeId,
        fee.student_id,
        receiptNumber,
        amountPaid,
        paymentMethod,
        transactionReference || null,
        actorUserId,
      ]
    );

    const newTotalPaid = alreadyPaid + Number(amountPaid);
    const nextStatus = newTotalPaid >= Number(fee.amount_due) - 0.01 ? "paid" : "partial";
    await conn.execute(`UPDATE fees SET status = ? WHERE id = ?`, [nextStatus, feeId]);

    await recordAuditLog({
      userId: actorUserId,
      action: "FEE_PAYMENT_RECORDED",
      entityType: "payment",
      entityId: payRes.insertId,
      ...ctx,
      details: { feeId, receiptNumber, amountPaid, paymentMethod },
      connection: conn,
      throwOnError: true,
    });

    return payRes.insertId;
  });

  const rows = await listPayments();
  return rows.find((r) => Number(r.id) === Number(paymentId));
}

export async function generatePaymentReceiptPdf(paymentId, requestingUser) {
  const [receipt] = await query(
    `SELECT
       p.id,
       p.receipt_number AS receiptNumber,
       p.amount_paid AS amountPaid,
       p.payment_method AS paymentMethod,
       p.transaction_reference AS transactionReference,
       p.paid_at AS paidAt,
       f.fee_title AS feeTitle,
       f.amount_due AS amountDue,
       st.user_id AS studentUserId,
       st.parent_id AS parentId,
       st.roll_number AS rollNumber,
       CONCAT_WS(' ', u.first_name, u.last_name) AS studentName,
       u.email AS studentEmail,
       c.name AS courseName,
       d.name AS departmentName
     FROM payments p
     INNER JOIN fees f ON f.id = p.fee_id
     INNER JOIN students st ON st.id = p.student_id
     INNER JOIN users u ON u.id = st.user_id
     INNER JOIN courses c ON c.id = st.course_id
     INNER JOIN departments d ON d.id = st.department_id
     WHERE p.id = ?
     LIMIT 1`,
    [paymentId]
  );

  if (!receipt) {
    throw new AppError(404, "Payment receipt not found.");
  }

  const isPrivileged = requestingUser.roles?.some((r) =>
    ["super_admin", "college_admin", "principal", "accountant"].includes(r)
  );
  if (!isPrivileged && Number(receipt.studentUserId) !== Number(requestingUser.id)) {
    // Also allow linked parent
    const [parentRow] = await query(
      `SELECT id FROM parents WHERE user_id = ? LIMIT 1`,
      [requestingUser.id]
    );
    if (!parentRow || Number(parentRow.id) !== Number(receipt.parentId)) {
      throw new AppError(403, "You are not authorized to download this receipt.");
    }
  }

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: "A4" });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve({ buffer: Buffer.concat(chunks), receipt }));
    doc.on("error", reject);

    doc.fontSize(20).fillColor("#172554").text("CampusCore College ERP", { align: "center" });
    doc.fontSize(11).fillColor("#475569").text("Official Fee Payment Receipt", { align: "center" });
    doc.moveDown(1.5);

    doc.fontSize(10).fillColor("#0f172a");
    doc.text(`Receipt Number: ${receipt.receiptNumber}`);
    doc.text(`Payment Date: ${new Date(receipt.paidAt).toLocaleString()}`);
    doc.text(`Student Name: ${receipt.studentName} (${receipt.rollNumber})`);
    doc.text(`Department / Course: ${receipt.departmentName} — ${receipt.courseName}`);
    doc.moveDown(1);

    doc.rect(50, doc.y, 495, 70).stroke("#cbd5e1");
    const boxY = doc.y + 12;
    doc.text(`Fee Description: ${receipt.feeTitle}`, 65, boxY);
    doc.text(`Payment Method: ${receipt.paymentMethod.toUpperCase()}`, 65, boxY + 18);
    doc.fontSize(12).text(`Amount Paid: INR ${Number(receipt.amountPaid).toFixed(2)}`, 65, boxY + 38);

    doc.moveDown(4);
    doc.fontSize(9).fillColor("#64748b").text("Generated electronically by CampusCore ERP.", { align: "center" });
    doc.end();
  });
}
