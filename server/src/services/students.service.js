import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { query, withTransaction } from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";
import { recordAuditLog } from "./audit.service.js";

const STUDENT_SORT_COLUMNS = {
  id: "s.id",
  rollNumber: "s.roll_number",
  fullName: "u.first_name",
  admissionDate: "s.admission_date",
  status: "s.status",
};

function computeGradePoints(percentage) {
  if (percentage >= 90) return { grade: "O", points: 10 };
  if (percentage >= 80) return { grade: "A+", points: 9 };
  if (percentage >= 70) return { grade: "A", points: 8 };
  if (percentage >= 60) return { grade: "B+", points: 7 };
  if (percentage >= 50) return { grade: "B", points: 6 };
  if (percentage >= 40) return { grade: "C", points: 5 };
  return { grade: "F", points: 0 };
}

export async function listParentOptions() {
  return query(
    `SELECT
       p.id,
       p.user_id AS userId,
       CONCAT_WS(' ', u.first_name, u.last_name) AS fullName,
       u.email,
       u.phone
     FROM parents p
     INNER JOIN users u ON u.id = p.user_id
     WHERE u.is_active = 1
     ORDER BY fullName ASC`
  );
}

export async function listStudents(queryParams) {
  const { page, limit, offset, search, sortColumn, sortOrder } = parsePagination(
    queryParams,
    {
      allowedSortColumns: STUDENT_SORT_COLUMNS,
      defaultSortBy: "rollNumber",
      defaultSortOrder: "ASC",
    }
  );

  const conditions = [];
  const params = [];

  if (queryParams.departmentId) {
    conditions.push("s.department_id = ?");
    params.push(Number(queryParams.departmentId));
  }
  if (queryParams.courseId) {
    conditions.push("s.course_id = ?");
    params.push(Number(queryParams.courseId));
  }
  if (queryParams.semesterId) {
    conditions.push("s.current_semester_id = ?");
    params.push(Number(queryParams.semesterId));
  }
  if (queryParams.status) {
    conditions.push("s.status = ?");
    params.push(queryParams.status);
  }
  if (search) {
    conditions.push(
      "(s.roll_number LIKE ? OR s.registration_number LIKE ? OR u.first_name LIKE ? OR u.last_name LIKE ? OR u.email LIKE ?)"
    );
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern, pattern, pattern);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [countRow] = await query(
    `SELECT COUNT(*) AS total
     FROM students s
     INNER JOIN users u ON u.id = s.user_id
     ${whereClause}`,
    params
  );

  const items = await query(
    `SELECT
       s.id,
       s.user_id AS userId,
       u.email,
       u.first_name AS firstName,
       u.last_name AS lastName,
       CONCAT_WS(' ', u.first_name, u.last_name) AS fullName,
       u.phone,
       u.is_active AS isActive,
       s.parent_id AS parentId,
       s.department_id AS departmentId,
       d.code AS departmentCode,
       d.name AS departmentName,
       s.course_id AS courseId,
       c.code AS courseCode,
       c.name AS courseName,
       s.current_semester_id AS currentSemesterId,
       sem.name AS semesterName,
       s.academic_year_id AS academicYearId,
       ay.name AS academicYearName,
       s.roll_number AS rollNumber,
       s.registration_number AS registrationNumber,
       DATE_FORMAT(s.admission_date, '%Y-%m-%d') AS admissionDate,
       DATE_FORMAT(s.date_of_birth, '%Y-%m-%d') AS dateOfBirth,
       s.gender,
       s.address,
       s.status
     FROM students s
     INNER JOIN users u ON u.id = s.user_id
     INNER JOIN departments d ON d.id = s.department_id
     INNER JOIN courses c ON c.id = s.course_id
     INNER JOIN semesters sem ON sem.id = s.current_semester_id
     INNER JOIN academic_years ay ON ay.id = s.academic_year_id
     ${whereClause}
     ORDER BY ${sortColumn} ${sortOrder}
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return {
    items: items.map((r) => ({ ...r, isActive: Boolean(r.isActive) })),
    pagination: buildPaginationMeta({ total: countRow?.total || 0, page, limit }),
  };
}

export async function getStudentById(id) {
  const [student] = await query(
    `SELECT
       s.id,
       s.user_id AS userId,
       u.email,
       u.first_name AS firstName,
       u.last_name AS lastName,
       CONCAT_WS(' ', u.first_name, u.last_name) AS fullName,
       u.phone,
       s.parent_id AS parentId,
       s.department_id AS departmentId,
       d.code AS departmentCode,
       d.name AS departmentName,
       s.course_id AS courseId,
       c.code AS courseCode,
       c.name AS courseName,
       s.current_semester_id AS currentSemesterId,
       sem.name AS semesterName,
       s.academic_year_id AS academicYearId,
       ay.name AS academicYearName,
       s.roll_number AS rollNumber,
       s.registration_number AS registrationNumber,
       DATE_FORMAT(s.admission_date, '%Y-%m-%d') AS admissionDate,
       DATE_FORMAT(s.date_of_birth, '%Y-%m-%d') AS dateOfBirth,
       s.gender,
       s.address,
       s.status
     FROM students s
     INNER JOIN users u ON u.id = s.user_id
     INNER JOIN departments d ON d.id = s.department_id
     INNER JOIN courses c ON c.id = s.course_id
     INNER JOIN semesters sem ON sem.id = s.current_semester_id
     INNER JOIN academic_years ay ON ay.id = s.academic_year_id
     WHERE s.id = ?
     LIMIT 1`,
    [id]
  );
  if (!student) {
    throw new AppError(404, "Student record not found.");
  }
  return student;
}

export async function createStudent({
  email,
  password,
  firstName,
  lastName,
  phone = null,
  departmentId,
  courseId,
  currentSemesterId,
  academicYearId,
  rollNumber,
  registrationNumber,
  admissionDate,
  dateOfBirth = null,
  gender = null,
  address = null,
  parentId = null,
  actorUserId,
  ipAddress,
  userAgent,
}) {
  const passwordHash = await bcrypt.hash(password, env.SECURITY.BCRYPT_SALT_ROUNDS);

  const studentId = await withTransaction(async (conn) => {
    const [roleRows] = await conn.execute(
      `SELECT id FROM roles WHERE slug = 'student' LIMIT 1`
    );
    if (roleRows.length === 0) {
      throw new AppError(400, "Student role not seeded.");
    }

    const [userRes] = await conn.execute(
      `INSERT INTO users (email, password_hash, first_name, last_name, phone, is_active)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [email, passwordHash, firstName, lastName, phone || null]
    );
    const userId = userRes.insertId;

    await conn.execute(`INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)`, [
      userId,
      roleRows[0].id,
    ]);

    const [studRes] = await conn.execute(
      `INSERT INTO students (
         user_id, parent_id, department_id, course_id, current_semester_id,
         academic_year_id, roll_number, registration_number, admission_date,
         date_of_birth, gender, address, status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [
        userId,
        parentId || null,
        departmentId,
        courseId,
        currentSemesterId,
        academicYearId,
        rollNumber,
        registrationNumber,
        admissionDate,
        dateOfBirth || null,
        gender || null,
        address || null,
      ]
    );

    const newStudentId = studRes.insertId;

    await conn.execute(
      `INSERT INTO enrollments (student_id, course_id, semester_id, academic_year_id, enrolled_on, status)
       VALUES (?, ?, ?, ?, ?, 'enrolled')`,
      [newStudentId, courseId, currentSemesterId, academicYearId, admissionDate]
    );

    await recordAuditLog({
      userId: actorUserId,
      action: "STUDENT_CREATED",
      entityType: "student",
      entityId: newStudentId,
      ipAddress,
      userAgent,
      details: { email, rollNumber, courseId },
      connection: conn,
      throwOnError: true,
    });

    return newStudentId;
  });

  return getStudentById(studentId);
}

export async function updateStudent({
  id,
  data,
  actorUserId,
  ipAddress,
  userAgent,
}) {
  const existing = await getStudentById(id);

  await withTransaction(async (conn) => {
    if (
      data.firstName !== undefined ||
      data.lastName !== undefined ||
      data.phone !== undefined
    ) {
      await conn.execute(
        `UPDATE users SET first_name = ?, last_name = ?, phone = ? WHERE id = ?`,
        [
          data.firstName ?? existing.firstName,
          data.lastName ?? existing.lastName,
          data.phone !== undefined ? data.phone : existing.phone,
          existing.userId,
        ]
      );
    }

    await conn.execute(
      `UPDATE students
       SET parent_id = ?, department_id = ?, course_id = ?, current_semester_id = ?,
           date_of_birth = ?, gender = ?, address = ?, status = ?
       WHERE id = ?`,
      [
        data.parentId !== undefined ? data.parentId : existing.parentId,
        data.departmentId ?? existing.departmentId,
        data.courseId ?? existing.courseId,
        data.currentSemesterId ?? existing.currentSemesterId,
        data.dateOfBirth !== undefined ? data.dateOfBirth : existing.dateOfBirth,
        data.gender !== undefined ? data.gender : existing.gender,
        data.address !== undefined ? data.address : existing.address,
        data.status ?? existing.status,
        id,
      ]
    );

    await recordAuditLog({
      userId: actorUserId,
      action: "STUDENT_UPDATED",
      entityType: "student",
      entityId: id,
      ipAddress,
      userAgent,
      details: data,
      connection: conn,
      throwOnError: true,
    });
  });

  return getStudentById(id);
}

export async function enrollStudent({
  studentId,
  courseId,
  semesterId,
  academicYearId,
  enrolledOn,
  actorUserId,
  ipAddress,
  userAgent,
}) {
  await getStudentById(studentId);
  const dateStr = enrolledOn || new Date().toISOString().slice(0, 10);

  await withTransaction(async (conn) => {
    await conn.execute(
      `INSERT INTO enrollments (student_id, course_id, semester_id, academic_year_id, enrolled_on, status)
       VALUES (?, ?, ?, ?, ?, 'enrolled')
       ON DUPLICATE KEY UPDATE status = 'enrolled'`,
      [studentId, courseId, semesterId, academicYearId, dateStr]
    );
    await conn.execute(
      `UPDATE students SET course_id = ?, current_semester_id = ?, academic_year_id = ? WHERE id = ?`,
      [courseId, semesterId, academicYearId, studentId]
    );
    await recordAuditLog({
      userId: actorUserId,
      action: "STUDENT_ENROLLED",
      entityType: "student",
      entityId: studentId,
      ipAddress,
      userAgent,
      details: { courseId, semesterId, academicYearId },
      connection: conn,
      throwOnError: true,
    });
  });

  return getStudentById(studentId);
}

/**
 * Aggregates everything needed for the Student Dashboard (Section 7):
 * profile, attendance %, timetable, exam schedule, results with SGPA/CGPA,
 * fees & payments, assignments & submissions, study materials, notices,
 * leave requests, library records, and notifications.
 */
export async function getStudentPortalOverview(userId) {
  const [student] = await query(
    `SELECT
       s.id,
       s.user_id AS userId,
       u.email,
       CONCAT_WS(' ', u.first_name, u.last_name) AS fullName,
       u.phone,
       s.roll_number AS rollNumber,
       s.registration_number AS registrationNumber,
       DATE_FORMAT(s.admission_date, '%Y-%m-%d') AS admissionDate,
       s.status,
       s.department_id AS departmentId,
       d.code AS departmentCode,
       d.name AS departmentName,
       s.course_id AS courseId,
       c.code AS courseCode,
       c.name AS courseName,
       s.current_semester_id AS currentSemesterId,
       sem.semester_number AS semesterNumber,
       sem.name AS semesterName,
       s.academic_year_id AS academicYearId,
       ay.name AS academicYearName
     FROM students s
     INNER JOIN users u ON u.id = s.user_id
     INNER JOIN departments d ON d.id = s.department_id
     INNER JOIN courses c ON c.id = s.course_id
     INNER JOIN semesters sem ON sem.id = s.current_semester_id
     INNER JOIN academic_years ay ON ay.id = s.academic_year_id
     WHERE s.user_id = ?
     LIMIT 1`,
    [userId]
  );

  if (!student) {
    return { profileFound: false, student: null };
  }

  const attendanceRows = await query(
    `SELECT
       sub.id AS subjectId,
       sub.code AS subjectCode,
       sub.name AS subjectName,
       COUNT(*) AS totalClasses,
       SUM(CASE WHEN a.status IN ('present', 'late') THEN 1 ELSE 0 END) AS attendedClasses
     FROM attendance a
     INNER JOIN subjects sub ON sub.id = a.subject_id
     WHERE a.student_id = ?
     GROUP BY sub.id, sub.code, sub.name
     ORDER BY sub.code ASC`,
    [student.id]
  );

  const totalClasses = attendanceRows.reduce((s, r) => s + Number(r.totalClasses), 0);
  const attendedClasses = attendanceRows.reduce(
    (s, r) => s + Number(r.attendedClasses),
    0
  );
  const overallAttendancePct =
    totalClasses > 0 ? Math.round((attendedClasses / totalClasses) * 100) : 100;

  const timetable = await query(
    `SELECT
       t.id,
       t.day_of_week AS dayOfWeek,
       TIME_FORMAT(t.start_time, '%H:%i') AS startTime,
       TIME_FORMAT(t.end_time, '%H:%i') AS endTime,
       t.room_number AS roomNumber,
       t.section,
       sub.code AS subjectCode,
       sub.name AS subjectName,
       CONCAT_WS(' ', fu.first_name, fu.last_name) AS facultyName
     FROM timetable t
     INNER JOIN subjects sub ON sub.id = t.subject_id
     INNER JOIN faculty f ON f.id = t.faculty_id
     INNER JOIN users fu ON fu.id = f.user_id
     WHERE t.course_id = ? AND t.semester_id = ?
     ORDER BY FIELD(t.day_of_week,'monday','tuesday','wednesday','thursday','friday','saturday'), t.start_time ASC`,
    [student.courseId, student.currentSemesterId]
  );

  const examinations = await query(
    `SELECT
       e.id,
       e.name,
       e.exam_type AS examType,
       DATE_FORMAT(e.exam_date, '%Y-%m-%d') AS examDate,
       TIME_FORMAT(e.start_time, '%H:%i') AS startTime,
       TIME_FORMAT(e.end_time, '%H:%i') AS endTime,
       e.max_marks AS maxMarks,
       e.passing_marks AS passingMarks,
       e.room_number AS roomNumber,
       sub.code AS subjectCode,
       sub.name AS subjectName
     FROM examinations e
     INNER JOIN subjects sub ON sub.id = e.subject_id
     WHERE e.course_id = ? AND e.semester_id = ?
     ORDER BY e.exam_date ASC, e.start_time ASC`,
    [student.courseId, student.currentSemesterId]
  );

  const results = await query(
    `SELECT
       m.id,
       m.marks_obtained AS marksObtained,
       m.grade,
       m.remarks,
       e.name AS examName,
       e.exam_type AS examType,
       e.max_marks AS maxMarks,
       e.passing_marks AS passingMarks,
       e.semester_id AS semesterId,
       sub.code AS subjectCode,
       sub.name AS subjectName,
       sub.credits
     FROM marks m
     INNER JOIN examinations e ON e.id = m.examination_id
     INNER JOIN subjects sub ON sub.id = e.subject_id
     WHERE m.student_id = ?
     ORDER BY e.exam_date DESC`,
    [student.id]
  );

  let weightedCurrent = 0;
  let creditsCurrent = 0;
  let weightedAll = 0;
  let creditsAll = 0;

  for (const r of results) {
    const pct = (Number(r.marksObtained) / Math.max(1, Number(r.maxMarks))) * 100;
    const { points } = computeGradePoints(pct);
    const credits = Number(r.credits || 3);
    weightedAll += points * credits;
    creditsAll += credits;
    if (Number(r.semesterId) === Number(student.currentSemesterId)) {
      weightedCurrent += points * credits;
      creditsCurrent += credits;
    }
  }

  const sgpa = creditsCurrent > 0 ? Number((weightedCurrent / creditsCurrent).toFixed(2)) : null;
  const cgpa = creditsAll > 0 ? Number((weightedAll / creditsAll).toFixed(2)) : null;

  const fees = await query(
    `SELECT
       f.id,
       f.fee_title AS feeTitle,
       f.amount_due AS amountDue,
       DATE_FORMAT(f.due_date, '%Y-%m-%d') AS dueDate,
       f.status,
       COALESCE((SELECT SUM(p.amount_paid) FROM payments p WHERE p.fee_id = f.id AND p.payment_status = 'completed'), 0) AS amountPaid
     FROM fees f
     WHERE f.student_id = ?
     ORDER BY f.due_date ASC`,
    [student.id]
  );

  const payments = await query(
    `SELECT
       p.id,
       p.fee_id AS feeId,
       p.receipt_number AS receiptNumber,
       p.amount_paid AS amountPaid,
       p.payment_method AS paymentMethod,
       p.payment_status AS paymentStatus,
       p.paid_at AS paidAt,
       f.fee_title AS feeTitle
     FROM payments p
     INNER JOIN fees f ON f.id = p.fee_id
     WHERE p.student_id = ?
     ORDER BY p.paid_at DESC`,
    [student.id]
  );

  const assignments = await query(
    `SELECT
       a.id,
       a.title,
       a.description,
       a.due_date AS dueDate,
       a.max_score AS maxScore,
       sub.code AS subjectCode,
       sub.name AS subjectName,
       subm.id AS submissionId,
       subm.submission_url AS submissionUrl,
       subm.submitted_at AS submittedAt,
       subm.score,
       subm.feedback
     FROM assignments a
     INNER JOIN subjects sub ON sub.id = a.subject_id
     LEFT JOIN submissions subm ON subm.assignment_id = a.id AND subm.student_id = ?
     WHERE sub.course_id = ? AND sub.semester_id = ?
     ORDER BY a.due_date ASC`,
    [student.id, student.courseId, student.currentSemesterId]
  );

  const studyMaterials = await query(
    `SELECT
       sm.id,
       sm.title,
       sm.description,
       sm.file_url AS fileUrl,
       sm.file_type AS fileType,
       sm.created_at AS createdAt,
       sub.code AS subjectCode,
       sub.name AS subjectName
     FROM study_materials sm
     INNER JOIN subjects sub ON sub.id = sm.subject_id
     WHERE sub.course_id = ? AND sub.semester_id = ?
     ORDER BY sm.created_at DESC`,
    [student.courseId, student.currentSemesterId]
  );

  const libraryIssues = await query(
    `SELECT
       bi.id,
       b.isbn,
       b.title,
       b.author,
       DATE_FORMAT(bi.issued_at, '%Y-%m-%d') AS issuedAt,
       DATE_FORMAT(bi.due_date, '%Y-%m-%d') AS dueDate,
       DATE_FORMAT(bi.returned_at, '%Y-%m-%d') AS returnedAt,
       bi.fine_amount AS fineAmount,
       bi.status
     FROM book_issues bi
     INNER JOIN books b ON b.id = bi.book_id
     WHERE bi.user_id = ?
     ORDER BY bi.issued_at DESC`,
    [userId]
  );

  const notices = await query(
    `SELECT
       n.id,
       n.title,
       n.content,
       n.is_pinned AS isPinned,
       n.published_at AS publishedAt
     FROM notices n
     WHERE (n.department_id IS NULL OR n.department_id = ?)
     ORDER BY n.is_pinned DESC, n.published_at DESC
     LIMIT 8`,
    [student.departmentId]
  );

  return {
    profileFound: true,
    student,
    attendance: {
      overallPercentage: overallAttendancePct,
      totalClasses,
      attendedClasses,
      bySubject: attendanceRows,
    },
    timetable,
    examinations,
    academics: {
      sgpa,
      cgpa,
      results,
    },
    finance: {
      fees,
      payments,
    },
    assignments,
    studyMaterials,
    libraryIssues,
    notices,
  };
}
