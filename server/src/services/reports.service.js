import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { query } from "../config/db.js";
import { AppError } from "../utils/AppError.js";

const REPORT_QUERIES = {
  students: {
    title: "Student Directory Report",
    sql: `SELECT st.roll_number AS RollNumber, CONCAT_WS(' ', u.first_name, u.last_name) AS Name,
                 u.email AS Email, d.code AS Department, c.code AS Course, sem.name AS Semester, st.status AS Status
          FROM students st
          INNER JOIN users u ON u.id = st.user_id
          INNER JOIN departments d ON d.id = st.department_id
          INNER JOIN courses c ON c.id = st.course_id
          INNER JOIN semesters sem ON sem.id = st.current_semester_id
          ORDER BY st.roll_number ASC`,
  },
  faculty: {
    title: "Faculty Directory Report",
    sql: `SELECT f.employee_code AS EmployeeCode, CONCAT_WS(' ', u.first_name, u.last_name) AS Name,
                 u.email AS Email, d.code AS Department, f.designation AS Designation, f.status AS Status
          FROM faculty f
          INNER JOIN users u ON u.id = f.user_id
          INNER JOIN departments d ON d.id = f.department_id
          ORDER BY f.employee_code ASC`,
  },
  attendance: {
    title: "Student Attendance Report",
    sql: `SELECT st.roll_number AS RollNumber, CONCAT_WS(' ', u.first_name, u.last_name) AS StudentName,
                 COUNT(a.id) AS TotalClasses,
                 SUM(CASE WHEN a.status IN ('present','late') THEN 1 ELSE 0 END) AS Attended,
                 ROUND(CASE WHEN COUNT(a.id)=0 THEN 0 ELSE (SUM(CASE WHEN a.status IN ('present','late') THEN 1 ELSE 0 END)*100.0)/COUNT(a.id) END, 1) AS Percentage
          FROM students st
          INNER JOIN users u ON u.id = st.user_id
          LEFT JOIN attendance a ON a.student_id = st.id
          GROUP BY st.id, st.roll_number, u.first_name, u.last_name
          ORDER BY st.roll_number ASC`,
  },
  faculty_attendance: {
    title: "Teacher Attendance Report",
    sql: `SELECT f.employee_code AS EmployeeCode, CONCAT_WS(' ', u.first_name, u.last_name) AS FacultyName,
                 d.code AS Department, COUNT(fa.id) AS TotalDays,
                 SUM(CASE WHEN fa.status IN ('present','late','half_day') THEN 1 ELSE 0 END) AS PresentDays,
                 ROUND(CASE WHEN COUNT(fa.id)=0 THEN 0 ELSE (SUM(CASE WHEN fa.status IN ('present','late','half_day') THEN 1 ELSE 0 END)*100.0)/COUNT(fa.id) END, 1) AS Percentage
          FROM faculty f
          INNER JOIN users u ON u.id = f.user_id
          INNER JOIN departments d ON d.id = f.department_id
          LEFT JOIN faculty_attendance fa ON fa.faculty_id = f.id
          GROUP BY f.id, f.employee_code, u.first_name, u.last_name, d.code
          ORDER BY f.employee_code ASC`,
  },
  departments: {
    title: "Department Summary Report",
    sql: `SELECT d.code AS Code, d.name AS Department,
                 (SELECT COUNT(*) FROM courses c WHERE c.department_id = d.id) AS Courses,
                 (SELECT COUNT(*) FROM students s WHERE s.department_id = d.id) AS Students,
                 (SELECT COUNT(*) FROM faculty f WHERE f.department_id = d.id) AS Faculty
          FROM departments d ORDER BY d.name ASC`,
  },
  examinations: {
    title: "Examinations Schedule Report",
    sql: `SELECT e.name AS ExamName, e.exam_type AS Type, sub.code AS SubjectCode, c.code AS Course,
                 DATE_FORMAT(e.exam_date, '%Y-%m-%d') AS ExamDate, e.max_marks AS MaxMarks
          FROM examinations e
          INNER JOIN subjects sub ON sub.id = e.subject_id
          INNER JOIN courses c ON c.id = e.course_id
          ORDER BY e.exam_date DESC`,
  },
  results: {
    title: "Student Results Report",
    sql: `SELECT st.roll_number AS RollNumber, CONCAT_WS(' ', u.first_name, u.last_name) AS StudentName,
                 e.name AS Examination, sub.code AS Subject, m.marks_obtained AS Marks, e.max_marks AS MaxMarks, m.grade AS Grade
          FROM marks m
          INNER JOIN examinations e ON e.id = m.examination_id
          INNER JOIN subjects sub ON sub.id = e.subject_id
          INNER JOIN students st ON st.id = m.student_id
          INNER JOIN users u ON u.id = st.user_id
          ORDER BY e.exam_date DESC, st.roll_number ASC`,
  },
  fee_collection: {
    title: "Fee Collection Report",
    sql: `SELECT p.receipt_number AS Receipt, st.roll_number AS RollNumber,
                 CONCAT_WS(' ', u.first_name, u.last_name) AS StudentName,
                 f.fee_title AS FeeTitle, p.amount_paid AS AmountPaid, p.payment_method AS Method,
                 DATE_FORMAT(p.paid_at, '%Y-%m-%d') AS PaidDate
          FROM payments p
          INNER JOIN fees f ON f.id = p.fee_id
          INNER JOIN students st ON st.id = p.student_id
          INNER JOIN users u ON u.id = st.user_id
          ORDER BY p.paid_at DESC`,
  },
  pending_payments: {
    title: "Pending Fee Payments Report",
    sql: `SELECT st.roll_number AS RollNumber, CONCAT_WS(' ', u.first_name, u.last_name) AS StudentName,
                 f.fee_title AS FeeTitle, f.amount_due AS AmountDue, f.status AS Status,
                 DATE_FORMAT(f.due_date, '%Y-%m-%d') AS DueDate
          FROM fees f
          INNER JOIN students st ON st.id = f.student_id
          INNER JOIN users u ON u.id = st.user_id
          WHERE f.status IN ('pending', 'partial', 'overdue')
          ORDER BY f.due_date ASC`,
  },
  library: {
    title: "Library Circulation Report",
    sql: `SELECT b.isbn AS ISBN, b.title AS BookTitle, CONCAT_WS(' ', u.first_name, u.last_name) AS Borrower,
                 DATE_FORMAT(bi.issued_at, '%Y-%m-%d') AS IssuedDate, DATE_FORMAT(bi.due_date, '%Y-%m-%d') AS DueDate,
                 bi.status AS Status, bi.fine_amount AS Fine
          FROM book_issues bi
          INNER JOIN books b ON b.id = bi.book_id
          INNER JOIN users u ON u.id = bi.user_id
          ORDER BY bi.issued_at DESC`,
  },
  placements: {
    title: "Campus Placements Report",
    sql: `SELECT pd.company_name AS Company, pd.job_role AS Role, pd.package_lpa AS PackageLPA,
                 st.roll_number AS RollNumber, CONCAT_WS(' ', u.first_name, u.last_name) AS StudentName,
                 pa.status AS Status
          FROM placement_applications pa
          INNER JOIN placement_drives pd ON pd.id = pa.drive_id
          INNER JOIN students st ON st.id = pa.student_id
          INNER JOIN users u ON u.id = st.user_id
          ORDER BY pd.drive_date DESC`,
  },
};

export function getAvailableReportTypes() {
  return Object.entries(REPORT_QUERIES).map(([key, val]) => ({
    key,
    title: val.title,
  }));
}

export async function generateReportData(reportType) {
  const def = REPORT_QUERIES[reportType];
  if (!def) {
    throw new AppError(400, `Unsupported report type: ${reportType}`);
  }
  const rows = await query(def.sql);
  return { title: def.title, rows };
}

export function buildCsvBuffer(rows) {
  if (!rows || rows.length === 0) {
    return Buffer.from("No records found\n", "utf8");
  }
  const headers = Object.keys(rows[0]);
  const escape = (val) => {
    const str = val === null || val === undefined ? "" : String(val);
    return `"${str.replaceAll('"', '""')}"`;
  };
  const lines = [
    headers.join(","),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(",")),
  ];
  return Buffer.from(lines.join("\n"), "utf8");
}

export async function buildExcelBuffer(title, rows) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(title.slice(0, 31));

  if (rows.length > 0) {
    const headers = Object.keys(rows[0]);
    sheet.columns = headers.map((h) => ({ header: h, key: h, width: 20 }));
    sheet.getRow(1).font = { bold: true };
    for (const row of rows) {
      sheet.addRow(row);
    }
  } else {
    sheet.addRow(["No records found"]);
  }

  const arrBuf = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrBuf);
}

export async function buildPdfBuffer(title, rows) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: "A4", layout: "landscape" });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fontSize(16).fillColor("#172554").text(`CampusCore ERP — ${title}`);
    doc.fontSize(9).fillColor("#64748b").text(`Generated: ${new Date().toLocaleString()}`);
    doc.moveDown(1);

    if (rows.length === 0) {
      doc.fontSize(11).fillColor("#0f172a").text("No records found for this report.");
    } else {
      const headers = Object.keys(rows[0]);
      doc.fontSize(9).fillColor("#172554").text(headers.join("  |  "));
      doc.moveTo(40, doc.y + 2).lineTo(780, doc.y + 2).stroke("#cbd5e1");
      doc.moveDown(0.5);

      doc.fontSize(8.5).fillColor("#0f172a");
      for (const row of rows.slice(0, 100)) {
        const line = headers
          .map((h) => (row[h] === null || row[h] === undefined ? "—" : String(row[h])))
          .join("  |  ");
        doc.text(line);
      }
    }

    doc.end();
  });
}
