import { query, withTransaction } from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { recordAuditLog } from "./audit.service.js";

export async function listAttendance({ subjectId, attendanceDate, courseId, semesterId } = {}) {
  const conditions = [];
  const params = [];

  if (subjectId) {
    conditions.push("a.subject_id = ?");
    params.push(Number(subjectId));
  }
  if (attendanceDate) {
    conditions.push("a.attendance_date = ?");
    params.push(attendanceDate);
  }
  if (courseId) {
    conditions.push("st.course_id = ?");
    params.push(Number(courseId));
  }
  if (semesterId) {
    conditions.push("st.current_semester_id = ?");
    params.push(Number(semesterId));
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  return query(
    `SELECT
       a.id,
       a.student_id AS studentId,
       st.roll_number AS rollNumber,
       CONCAT_WS(' ', su.first_name, su.last_name) AS studentName,
       a.subject_id AS subjectId,
       sub.code AS subjectCode,
       sub.name AS subjectName,
       DATE_FORMAT(a.attendance_date, '%Y-%m-%d') AS attendanceDate,
       a.status,
       a.remarks,
       CONCAT_WS(' ', fu.first_name, fu.last_name) AS markedByFaculty
     FROM attendance a
     INNER JOIN students st ON st.id = a.student_id
     INNER JOIN users su ON su.id = st.user_id
     INNER JOIN subjects sub ON sub.id = a.subject_id
     INNER JOIN faculty f ON f.id = a.faculty_id
     INNER JOIN users fu ON fu.id = f.user_id
     ${whereClause}
     ORDER BY a.attendance_date DESC, st.roll_number ASC
     LIMIT 200`,
    params
  );
}

export async function getAttendancePercentageReport({ courseId, semesterId } = {}) {
  const conditions = [];
  const params = [];
  if (courseId) {
    conditions.push("st.course_id = ?");
    params.push(Number(courseId));
  }
  if (semesterId) {
    conditions.push("st.current_semester_id = ?");
    params.push(Number(semesterId));
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  return query(
    `SELECT
       st.id AS studentId,
       st.roll_number AS rollNumber,
       CONCAT_WS(' ', u.first_name, u.last_name) AS studentName,
       c.code AS courseCode,
       COUNT(a.id) AS totalClasses,
       SUM(CASE WHEN a.status IN ('present', 'late') THEN 1 ELSE 0 END) AS attendedClasses,
       ROUND(
         CASE WHEN COUNT(a.id) = 0 THEN 0
              ELSE (SUM(CASE WHEN a.status IN ('present', 'late') THEN 1 ELSE 0 END) * 100.0) / COUNT(a.id)
         END, 1
       ) AS percentage
     FROM students st
     INNER JOIN users u ON u.id = st.user_id
     INNER JOIN courses c ON c.id = st.course_id
     LEFT JOIN attendance a ON a.student_id = st.id
     ${whereClause}
     GROUP BY st.id, st.roll_number, u.first_name, u.last_name, c.code
     ORDER BY st.roll_number ASC`,
    params
  );
}

export async function markBulkAttendance({
  subjectId,
  academicYearId,
  attendanceDate,
  records,
  actorUser,
  ipAddress,
  userAgent,
}) {
  // Resolve faculty_id for the actor, or fallback to first assigned faculty if Admin/HOD
  const [facultyRows] = await query(
    `SELECT id FROM faculty WHERE user_id = ? LIMIT 1`,
    [actorUser.id]
  ).then((rows) => [rows]);

  let facultyId = facultyRows[0]?.id;
  if (!facultyId) {
    const fallback = await query(
      `SELECT faculty_id AS id FROM faculty_subjects WHERE subject_id = ? LIMIT 1`,
      [subjectId]
    );
    facultyId = fallback[0]?.id;
  }
  if (!facultyId) {
    const anyFaculty = await query(`SELECT id FROM faculty LIMIT 1`);
    facultyId = anyFaculty[0]?.id;
  }
  if (!facultyId) {
    throw new AppError(
      400,
      "No faculty profile exists yet to attribute attendance marking."
    );
  }

  const canEdit =
    actorUser.roles?.includes("super_admin") ||
    actorUser.roles?.includes("college_admin") ||
    actorUser.roles?.includes("hod") ||
    actorUser.permissions?.includes("attendance.edit");

  await withTransaction(async (conn) => {
    for (const rec of records) {
      const [existing] = await conn.execute(
        `SELECT id FROM attendance WHERE student_id = ? AND subject_id = ? AND attendance_date = ? LIMIT 1`,
        [rec.studentId, subjectId, attendanceDate]
      );

      if (existing.length > 0 && !canEdit) {
        throw new AppError(
          403,
          "Attendance already marked for this date. Editing requires HOD/Admin authorization."
        );
      }

      await conn.execute(
        `INSERT INTO attendance (student_id, subject_id, faculty_id, academic_year_id, attendance_date, status, remarks)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE status = VALUES(status), remarks = VALUES(remarks), faculty_id = VALUES(faculty_id)`,
        [
          rec.studentId,
          subjectId,
          facultyId,
          academicYearId,
          attendanceDate,
          rec.status,
          rec.remarks || null,
        ]
      );
    }

    await recordAuditLog({
      userId: actorUser.id,
      action: "ATTENDANCE_MARKED",
      entityType: "attendance",
      entityId: subjectId,
      ipAddress,
      userAgent,
      details: { subjectId, attendanceDate, count: records.length },
      connection: conn,
      throwOnError: true,
    });
  });

  return listAttendance({ subjectId, attendanceDate });
}

// Timetable
export async function listTimetable({ courseId, semesterId, facultyId } = {}) {
  const conditions = [];
  const params = [];

  if (courseId) {
    conditions.push("t.course_id = ?");
    params.push(Number(courseId));
  }
  if (semesterId) {
    conditions.push("t.semester_id = ?");
    params.push(Number(semesterId));
  }
  if (facultyId) {
    conditions.push("t.faculty_id = ?");
    params.push(Number(facultyId));
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  return query(
    `SELECT
       t.id,
       t.course_id AS courseId,
       c.code AS courseCode,
       c.name AS courseName,
       t.semester_id AS semesterId,
       sem.name AS semesterName,
       t.subject_id AS subjectId,
       sub.code AS subjectCode,
       sub.name AS subjectName,
       t.faculty_id AS facultyId,
       CONCAT_WS(' ', u.first_name, u.last_name) AS facultyName,
       t.academic_year_id AS academicYearId,
       t.day_of_week AS dayOfWeek,
       TIME_FORMAT(t.start_time, '%H:%i') AS startTime,
       TIME_FORMAT(t.end_time, '%H:%i') AS endTime,
       t.room_number AS roomNumber,
       t.section
     FROM timetable t
     INNER JOIN courses c ON c.id = t.course_id
     INNER JOIN semesters sem ON sem.id = t.semester_id
     INNER JOIN subjects sub ON sub.id = t.subject_id
     INNER JOIN faculty f ON f.id = t.faculty_id
     INNER JOIN users u ON u.id = f.user_id
     ${whereClause}
     ORDER BY FIELD(t.day_of_week,'monday','tuesday','wednesday','thursday','friday','saturday'), t.start_time ASC`,
    params
  );
}

export async function createTimetableSlot(payload, actorUserId, ctx) {
  const result = await query(
    `INSERT INTO timetable (
       course_id, semester_id, subject_id, faculty_id, academic_year_id,
       day_of_week, start_time, end_time, room_number, section
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      payload.courseId,
      payload.semesterId,
      payload.subjectId,
      payload.facultyId,
      payload.academicYearId,
      payload.dayOfWeek,
      payload.startTime,
      payload.endTime,
      payload.roomNumber || null,
      payload.section || "A",
    ]
  );

  await recordAuditLog({
    userId: actorUserId,
    action: "TIMETABLE_SLOT_CREATED",
    entityType: "timetable",
    entityId: result.insertId,
    ...ctx,
    details: payload,
  });

  return listTimetable({ courseId: payload.courseId, semesterId: payload.semesterId });
}

export async function deleteTimetableSlot(id, actorUserId, ctx) {
  await query(`DELETE FROM timetable WHERE id = ?`, [id]);
  await recordAuditLog({
    userId: actorUserId,
    action: "TIMETABLE_SLOT_DELETED",
    entityType: "timetable",
    entityId: id,
    ...ctx,
  });
}

// ----------------------------------------------------------------------------
// TEACHER / FACULTY ATTENDANCE
// ----------------------------------------------------------------------------

export async function listFacultyAttendance({
  departmentId,
  attendanceDate,
  facultyId,
} = {}) {
  const conditions = [];
  const params = [];

  if (departmentId) {
    conditions.push("fa.department_id = ?");
    params.push(Number(departmentId));
  }
  if (attendanceDate) {
    conditions.push("fa.attendance_date = ?");
    params.push(attendanceDate);
  }
  if (facultyId) {
    conditions.push("fa.faculty_id = ?");
    params.push(Number(facultyId));
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  return query(
    `SELECT
       fa.id,
       fa.faculty_id AS facultyId,
       f.employee_code AS employeeCode,
       CONCAT_WS(' ', u.first_name, u.last_name) AS facultyName,
       fa.department_id AS departmentId,
       d.code AS departmentCode,
       d.name AS departmentName,
       DATE_FORMAT(fa.attendance_date, '%Y-%m-%d') AS attendanceDate,
       fa.status,
       fa.remarks
     FROM faculty_attendance fa
     INNER JOIN faculty f ON f.id = fa.faculty_id
     INNER JOIN users u ON u.id = f.user_id
     INNER JOIN departments d ON d.id = fa.department_id
     ${whereClause}
     ORDER BY fa.attendance_date DESC, f.employee_code ASC
     LIMIT 200`,
    params
  );
}

export async function getFacultyAttendanceSummary({ departmentId } = {}) {
  const conditions = [];
  const params = [];
  if (departmentId) {
    conditions.push("f.department_id = ?");
    params.push(Number(departmentId));
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  return query(
    `SELECT
       f.id AS facultyId,
       f.employee_code AS employeeCode,
       CONCAT_WS(' ', u.first_name, u.last_name) AS facultyName,
       d.code AS departmentCode,
       d.name AS departmentName,
       f.designation,
       COUNT(fa.id) AS totalDays,
       SUM(CASE WHEN fa.status IN ('present', 'late', 'half_day') THEN 1 ELSE 0 END) AS presentDays,
       ROUND(
         CASE WHEN COUNT(fa.id) = 0 THEN 0
              ELSE (SUM(CASE WHEN fa.status IN ('present', 'late', 'half_day') THEN 1 ELSE 0 END) * 100.0) / COUNT(fa.id)
         END, 1
       ) AS percentage
     FROM faculty f
     INNER JOIN users u ON u.id = f.user_id
     INNER JOIN departments d ON d.id = f.department_id
     LEFT JOIN faculty_attendance fa ON fa.faculty_id = f.id
     ${whereClause}
     GROUP BY f.id, f.employee_code, u.first_name, u.last_name, d.code, d.name, f.designation
     ORDER BY f.employee_code ASC`,
    params
  );
}

export async function markBulkFacultyAttendance({
  attendanceDate,
  records,
  actorUser,
  ipAddress,
  userAgent,
}) {
  await withTransaction(async (conn) => {
    for (const rec of records) {
      const [facRows] = await conn.execute(
        `SELECT id, department_id FROM faculty WHERE id = ? LIMIT 1`,
        [rec.facultyId]
      );
      if (facRows.length === 0) {
        throw new AppError(404, `Faculty member #${rec.facultyId} not found.`);
      }

      await conn.execute(
        `INSERT INTO faculty_attendance (faculty_id, department_id, attendance_date, status, remarks, marked_by_user_id)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           status = VALUES(status),
           remarks = VALUES(remarks),
           marked_by_user_id = VALUES(marked_by_user_id)`,
        [
          rec.facultyId,
          facRows[0].department_id,
          attendanceDate,
          rec.status,
          rec.remarks || null,
          actorUser.id,
        ]
      );
    }

    await recordAuditLog({
      userId: actorUser.id,
      action: "FACULTY_ATTENDANCE_MARKED",
      entityType: "faculty_attendance",
      ipAddress,
      userAgent,
      details: { attendanceDate, count: records.length },
      connection: conn,
      throwOnError: true,
    });
  });

  return listFacultyAttendance({ attendanceDate });
}
