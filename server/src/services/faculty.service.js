import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { query, withTransaction } from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";
import { recordAuditLog } from "./audit.service.js";

const FACULTY_SORT_COLUMNS = {
  id: "f.id",
  employeeCode: "f.employee_code",
  fullName: "u.first_name",
  joiningDate: "f.joining_date",
  status: "f.status",
};

export async function listFaculty(queryParams) {
  const { page, limit, offset, search, sortColumn, sortOrder } = parsePagination(
    queryParams,
    {
      allowedSortColumns: FACULTY_SORT_COLUMNS,
      defaultSortBy: "employeeCode",
      defaultSortOrder: "ASC",
    }
  );

  const conditions = [];
  const params = [];

  if (queryParams.departmentId) {
    conditions.push("f.department_id = ?");
    params.push(Number(queryParams.departmentId));
  }
  if (queryParams.status) {
    conditions.push("f.status = ?");
    params.push(queryParams.status);
  }
  if (search) {
    conditions.push(
      "(f.employee_code LIKE ? OR f.designation LIKE ? OR u.first_name LIKE ? OR u.last_name LIKE ? OR u.email LIKE ?)"
    );
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern, pattern, pattern);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [countRow] = await query(
    `SELECT COUNT(*) AS total
     FROM faculty f
     INNER JOIN users u ON u.id = f.user_id
     ${whereClause}`,
    params
  );

  const items = await query(
    `SELECT
       f.id,
       f.user_id AS userId,
       u.email,
       u.first_name AS firstName,
       u.last_name AS lastName,
       CONCAT_WS(' ', u.first_name, u.last_name) AS fullName,
       u.phone,
       u.is_active AS isActive,
       f.department_id AS departmentId,
       d.code AS departmentCode,
       d.name AS departmentName,
       f.employee_code AS employeeCode,
       f.designation,
       f.qualification,
       f.specialization,
       DATE_FORMAT(f.joining_date, '%Y-%m-%d') AS joiningDate,
       f.status,
       (SELECT COUNT(*) FROM faculty_subjects fs WHERE fs.faculty_id = f.id) AS assignedSubjectsCount
     FROM faculty f
     INNER JOIN users u ON u.id = f.user_id
     INNER JOIN departments d ON d.id = f.department_id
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

export async function getFacultyById(id) {
  const [row] = await query(
    `SELECT
       f.id,
       f.user_id AS userId,
       u.email,
       u.first_name AS firstName,
       u.last_name AS lastName,
       CONCAT_WS(' ', u.first_name, u.last_name) AS fullName,
       u.phone,
       f.department_id AS departmentId,
       d.code AS departmentCode,
       d.name AS departmentName,
       f.employee_code AS employeeCode,
       f.designation,
       f.qualification,
       f.specialization,
       DATE_FORMAT(f.joining_date, '%Y-%m-%d') AS joiningDate,
       f.status
     FROM faculty f
     INNER JOIN users u ON u.id = f.user_id
     INNER JOIN departments d ON d.id = f.department_id
     WHERE f.id = ?
     LIMIT 1`,
    [id]
  );
  if (!row) {
    throw new AppError(404, "Faculty profile not found.");
  }
  return row;
}

export async function createFaculty({
  email,
  password,
  firstName,
  lastName,
  phone = null,
  departmentId,
  employeeCode,
  designation,
  qualification = null,
  specialization = null,
  joiningDate,
  roleSlug = "faculty",
  actorUserId,
  ipAddress,
  userAgent,
}) {
  const passwordHash = await bcrypt.hash(password, env.SECURITY.BCRYPT_SALT_ROUNDS);

  const facultyId = await withTransaction(async (conn) => {
    const [roleRows] = await conn.execute(
      `SELECT id FROM roles WHERE slug = ? LIMIT 1`,
      [roleSlug]
    );
    if (roleRows.length === 0) {
      throw new AppError(400, `Role "${roleSlug}" not found.`);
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

    const [facRes] = await conn.execute(
      `INSERT INTO faculty (
         user_id, department_id, employee_code, designation,
         qualification, specialization, joining_date, status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active')`,
      [
        userId,
        departmentId,
        employeeCode,
        designation,
        qualification || null,
        specialization || null,
        joiningDate,
      ]
    );

    await recordAuditLog({
      userId: actorUserId,
      action: "FACULTY_CREATED",
      entityType: "faculty",
      entityId: facRes.insertId,
      ipAddress,
      userAgent,
      details: { email, employeeCode, departmentId },
      connection: conn,
      throwOnError: true,
    });

    return facRes.insertId;
  });

  return getFacultyById(facultyId);
}

export async function updateFaculty({ id, data, actorUserId, ipAddress, userAgent }) {
  const existing = await getFacultyById(id);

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
      `UPDATE faculty
       SET department_id = ?, designation = ?, qualification = ?,
           specialization = ?, status = ?
       WHERE id = ?`,
      [
        data.departmentId ?? existing.departmentId,
        data.designation ?? existing.designation,
        data.qualification !== undefined ? data.qualification : existing.qualification,
        data.specialization !== undefined
          ? data.specialization
          : existing.specialization,
        data.status ?? existing.status,
        id,
      ]
    );

    await recordAuditLog({
      userId: actorUserId,
      action: "FACULTY_UPDATED",
      entityType: "faculty",
      entityId: id,
      ipAddress,
      userAgent,
      details: data,
      connection: conn,
      throwOnError: true,
    });
  });

  return getFacultyById(id);
}

export async function listFacultySubjectAssignments(facultyId = null) {
  const conditions = [];
  const params = [];
  if (facultyId) {
    conditions.push("fs.faculty_id = ?");
    params.push(Number(facultyId));
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  return query(
    `SELECT
       fs.id,
       fs.faculty_id AS facultyId,
       f.employee_code AS employeeCode,
       CONCAT_WS(' ', u.first_name, u.last_name) AS facultyName,
       fs.subject_id AS subjectId,
       sub.code AS subjectCode,
       sub.name AS subjectName,
       c.name AS courseName,
       sem.name AS semesterName,
       fs.academic_year_id AS academicYearId,
       ay.name AS academicYearName,
       fs.section
     FROM faculty_subjects fs
     INNER JOIN faculty f ON f.id = fs.faculty_id
     INNER JOIN users u ON u.id = f.user_id
     INNER JOIN subjects sub ON sub.id = fs.subject_id
     INNER JOIN courses c ON c.id = sub.course_id
     INNER JOIN semesters sem ON sem.id = sub.semester_id
     INNER JOIN academic_years ay ON ay.id = fs.academic_year_id
     ${whereClause}
     ORDER BY fs.id DESC`,
    params
  );
}

export async function assignFacultySubject({
  facultyId,
  subjectId,
  academicYearId,
  section = "A",
  actorUserId,
  ipAddress,
  userAgent,
}) {
  const result = await query(
    `INSERT INTO faculty_subjects (faculty_id, subject_id, academic_year_id, section)
     VALUES (?, ?, ?, ?)`,
    [facultyId, subjectId, academicYearId, section]
  );

  await recordAuditLog({
    userId: actorUserId,
    action: "FACULTY_SUBJECT_ASSIGNED",
    entityType: "faculty_subject",
    entityId: result.insertId,
    ipAddress,
    userAgent,
    details: { facultyId, subjectId, academicYearId, section },
  });

  return listFacultySubjectAssignments(facultyId);
}

export async function removeFacultySubjectAssignment({
  id,
  actorUserId,
  ipAddress,
  userAgent,
}) {
  await query(`DELETE FROM faculty_subjects WHERE id = ?`, [id]);
  await recordAuditLog({
    userId: actorUserId,
    action: "FACULTY_SUBJECT_UNASSIGNED",
    entityType: "faculty_subject",
    entityId: id,
    ipAddress,
    userAgent,
  });
}

/**
 * Aggregates Faculty Portal data (Section 8):
 * profile, assigned subjects & classes, timetable, assignments,
 * pending submissions, study materials, and notices.
 */
export async function getFacultyPortalOverview(userId) {
  const [faculty] = await query(
    `SELECT
       f.id,
       f.user_id AS userId,
       u.email,
       CONCAT_WS(' ', u.first_name, u.last_name) AS fullName,
       f.department_id AS departmentId,
       d.code AS departmentCode,
       d.name AS departmentName,
       f.employee_code AS employeeCode,
       f.designation,
       f.qualification,
       f.specialization,
       DATE_FORMAT(f.joining_date, '%Y-%m-%d') AS joiningDate,
       f.status
     FROM faculty f
     INNER JOIN users u ON u.id = f.user_id
     INNER JOIN departments d ON d.id = f.department_id
     WHERE f.user_id = ?
     LIMIT 1`,
    [userId]
  );

  if (!faculty) {
    return { profileFound: false, faculty: null };
  }

  const assignedSubjects = await listFacultySubjectAssignments(faculty.id);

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
       c.code AS courseCode,
       sem.name AS semesterName
     FROM timetable t
     INNER JOIN subjects sub ON sub.id = t.subject_id
     INNER JOIN courses c ON c.id = t.course_id
     INNER JOIN semesters sem ON sem.id = t.semester_id
     WHERE t.faculty_id = ?
     ORDER BY FIELD(t.day_of_week,'monday','tuesday','wednesday','thursday','friday','saturday'), t.start_time ASC`,
    [faculty.id]
  );

  const assignments = await query(
    `SELECT
       a.id,
       a.title,
       a.due_date AS dueDate,
       a.max_score AS maxScore,
       sub.code AS subjectCode,
       sub.name AS subjectName,
       (SELECT COUNT(*) FROM submissions s WHERE s.assignment_id = a.id) AS submissionsCount
     FROM assignments a
     INNER JOIN subjects sub ON sub.id = a.subject_id
     WHERE a.faculty_id = ?
     ORDER BY a.due_date DESC`,
    [faculty.id]
  );

  const notices = await query(
    `SELECT id, title, content, is_pinned AS isPinned, published_at AS publishedAt
     FROM notices
     WHERE department_id IS NULL OR department_id = ?
     ORDER BY is_pinned DESC, published_at DESC
     LIMIT 6`,
    [faculty.departmentId]
  );

  const attendanceRecords = await query(
    `SELECT DATE_FORMAT(attendance_date, '%Y-%m-%d') AS attendanceDate, status, remarks
     FROM faculty_attendance
     WHERE faculty_id = ?
     ORDER BY attendance_date DESC
     LIMIT 10`,
    [faculty.id]
  );

  const [attStat] = await query(
    `SELECT
       COUNT(*) AS totalDays,
       SUM(CASE WHEN status IN ('present', 'late', 'half_day') THEN 1 ELSE 0 END) AS presentDays
     FROM faculty_attendance
     WHERE faculty_id = ?`,
    [faculty.id]
  );

  const totalDays = Number(attStat?.totalDays || 0);
  const presentDays = Number(attStat?.presentDays || 0);
  const attendancePercentage =
    totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 100;

  return {
    profileFound: true,
    faculty,
    assignedSubjects,
    timetable,
    assignments,
    notices,
    attendance: {
      totalDays,
      presentDays,
      percentage: attendancePercentage,
      recent: attendanceRecords,
    },
  };
}
