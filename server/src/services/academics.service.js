import { query, withTransaction } from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";
import { recordAuditLog } from "./audit.service.js";

const DEPT_SORT_COLUMNS = {
  id: "d.id",
  code: "d.code",
  name: "d.name",
  createdAt: "d.created_at",
};

const COURSE_SORT_COLUMNS = {
  id: "c.id",
  code: "c.code",
  name: "c.name",
  degreeLevel: "c.degree_level",
  createdAt: "c.created_at",
};

// ----------------------------------------------------------------------------
// ACADEMIC YEARS
// ----------------------------------------------------------------------------

export async function listAcademicYears() {
  return query(
    `SELECT
       id,
       name,
       DATE_FORMAT(start_date, '%Y-%m-%d') AS startDate,
       DATE_FORMAT(end_date, '%Y-%m-%d') AS endDate,
       is_current AS isCurrent,
       created_at AS createdAt
     FROM academic_years
     ORDER BY is_current DESC, start_date DESC`
  );
}

export async function createAcademicYear({
  name,
  startDate,
  endDate,
  isCurrent = false,
  actorUserId,
  ipAddress,
  userAgent,
}) {
  const newId = await withTransaction(async (conn) => {
    if (isCurrent) {
      await conn.execute(`UPDATE academic_years SET is_current = 0`);
    }

    const [result] = await conn.execute(
      `INSERT INTO academic_years (name, start_date, end_date, is_current)
       VALUES (?, ?, ?, ?)`,
      [name, startDate, endDate, isCurrent ? 1 : 0]
    );

    await recordAuditLog({
      userId: actorUserId,
      action: "ACADEMIC_YEAR_CREATED",
      entityType: "academic_year",
      entityId: result.insertId,
      ipAddress,
      userAgent,
      details: { name, isCurrent },
      connection: conn,
      throwOnError: true,
    });

    return result.insertId;
  });

  const [row] = await query(
    `SELECT id, name, DATE_FORMAT(start_date, '%Y-%m-%d') AS startDate,
            DATE_FORMAT(end_date, '%Y-%m-%d') AS endDate, is_current AS isCurrent
     FROM academic_years WHERE id = ?`,
    [newId]
  );
  return row;
}

export async function setCurrentAcademicYear({
  id,
  actorUserId,
  ipAddress,
  userAgent,
}) {
  await withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      `SELECT id, name FROM academic_years WHERE id = ? LIMIT 1`,
      [id]
    );
    if (rows.length === 0) {
      throw new AppError(404, "Academic year not found.");
    }

    await conn.execute(`UPDATE academic_years SET is_current = 0`);
    await conn.execute(`UPDATE academic_years SET is_current = 1 WHERE id = ?`, [id]);

    await recordAuditLog({
      userId: actorUserId,
      action: "ACADEMIC_YEAR_ACTIVATED",
      entityType: "academic_year",
      entityId: id,
      ipAddress,
      userAgent,
      details: { name: rows[0].name },
      connection: conn,
      throwOnError: true,
    });
  });

  return listAcademicYears();
}

export async function deleteAcademicYear({ id, actorUserId, ipAddress, userAgent }) {
  const [row] = await query(
    `SELECT id, name, is_current AS isCurrent FROM academic_years WHERE id = ? LIMIT 1`,
    [id]
  );
  if (!row) {
    throw new AppError(404, "Academic year not found.");
  }
  if (row.isCurrent) {
    throw new AppError(400, "Cannot delete the active academic year.");
  }

  await query(`DELETE FROM academic_years WHERE id = ?`, [id]);
  await recordAuditLog({
    userId: actorUserId,
    action: "ACADEMIC_YEAR_DELETED",
    entityType: "academic_year",
    entityId: id,
    ipAddress,
    userAgent,
    details: { name: row.name },
  });
}

// ----------------------------------------------------------------------------
// DEPARTMENTS
// ----------------------------------------------------------------------------

export async function listDepartments(queryParams) {
  const { page, limit, offset, search, sortColumn, sortOrder } = parsePagination(
    queryParams,
    {
      allowedSortColumns: DEPT_SORT_COLUMNS,
      defaultSortBy: "name",
      defaultSortOrder: "ASC",
    }
  );

  const conditions = [];
  const params = [];

  if (search) {
    conditions.push("(d.code LIKE ? OR d.name LIKE ? OR d.description LIKE ?)");
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [countRow] = await query(
    `SELECT COUNT(*) AS total FROM departments d ${whereClause}`,
    params
  );

  const items = await query(
    `SELECT
       d.id,
       d.code,
       d.name,
       d.description,
       d.hod_user_id AS hodUserId,
       CONCAT_WS(' ', u.first_name, u.last_name) AS hodName,
       u.email AS hodEmail,
       (SELECT COUNT(*) FROM courses c WHERE c.department_id = d.id) AS coursesCount,
       (SELECT COUNT(*) FROM students s WHERE s.department_id = d.id) AS studentsCount,
       d.created_at AS createdAt,
       d.updated_at AS updatedAt
     FROM departments d
     LEFT JOIN users u ON u.id = d.hod_user_id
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

export async function listHodCandidates() {
  return query(
    `SELECT DISTINCT
       u.id,
       CONCAT_WS(' ', u.first_name, u.last_name) AS fullName,
       u.email,
       r.name AS roleName
     FROM users u
     INNER JOIN user_roles ur ON ur.user_id = u.id
     INNER JOIN roles r ON r.id = ur.role_id
     WHERE u.is_active = 1 AND r.slug IN ('hod', 'faculty', 'principal')
     ORDER BY fullName ASC`
  );
}

export async function createDepartment({
  code,
  name,
  description = null,
  hodUserId = null,
  actorUserId,
  ipAddress,
  userAgent,
}) {
  if (hodUserId) {
    const [hodUser] = await query(`SELECT id FROM users WHERE id = ? LIMIT 1`, [
      hodUserId,
    ]);
    if (!hodUser) {
      throw new AppError(400, "Selected HOD user does not exist.");
    }
  }

  const result = await query(
    `INSERT INTO departments (code, name, description, hod_user_id)
     VALUES (?, ?, ?, ?)`,
    [code, name, description || null, hodUserId || null]
  );

  await recordAuditLog({
    userId: actorUserId,
    action: "DEPARTMENT_CREATED",
    entityType: "department",
    entityId: result.insertId,
    ipAddress,
    userAgent,
    details: { code, name },
  });

  const [created] = await query(
    `SELECT d.id, d.code, d.name, d.description, d.hod_user_id AS hodUserId,
            CONCAT_WS(' ', u.first_name, u.last_name) AS hodName
     FROM departments d
     LEFT JOIN users u ON u.id = d.hod_user_id
     WHERE d.id = ?`,
    [result.insertId]
  );
  return created;
}

export async function updateDepartment({
  id,
  data,
  actorUserId,
  ipAddress,
  userAgent,
}) {
  const [existing] = await query(`SELECT * FROM departments WHERE id = ? LIMIT 1`, [id]);
  if (!existing) {
    throw new AppError(404, "Department not found.");
  }

  const nextCode = data.code ?? existing.code;
  const nextName = data.name ?? existing.name;
  const nextDesc =
    data.description !== undefined ? data.description : existing.description;
  const nextHod =
    data.hodUserId !== undefined ? data.hodUserId : existing.hod_user_id;

  if (nextHod) {
    const [hodUser] = await query(`SELECT id FROM users WHERE id = ? LIMIT 1`, [nextHod]);
    if (!hodUser) {
      throw new AppError(400, "Selected HOD user does not exist.");
    }
  }

  await query(
    `UPDATE departments
     SET code = ?, name = ?, description = ?, hod_user_id = ?
     WHERE id = ?`,
    [nextCode, nextName, nextDesc || null, nextHod || null, id]
  );

  await recordAuditLog({
    userId: actorUserId,
    action: "DEPARTMENT_UPDATED",
    entityType: "department",
    entityId: id,
    ipAddress,
    userAgent,
    details: { code: nextCode, name: nextName },
  });

  const [updated] = await query(
    `SELECT d.id, d.code, d.name, d.description, d.hod_user_id AS hodUserId,
            CONCAT_WS(' ', u.first_name, u.last_name) AS hodName
     FROM departments d
     LEFT JOIN users u ON u.id = d.hod_user_id
     WHERE d.id = ?`,
    [id]
  );
  return updated;
}

export async function deleteDepartment({ id, actorUserId, ipAddress, userAgent }) {
  const [existing] = await query(
    `SELECT id, code, name FROM departments WHERE id = ? LIMIT 1`,
    [id]
  );
  if (!existing) {
    throw new AppError(404, "Department not found.");
  }

  await query(`DELETE FROM departments WHERE id = ?`, [id]);
  await recordAuditLog({
    userId: actorUserId,
    action: "DEPARTMENT_DELETED",
    entityType: "department",
    entityId: id,
    ipAddress,
    userAgent,
    details: { code: existing.code, name: existing.name },
  });
}

// ----------------------------------------------------------------------------
// COURSES & SEMESTERS
// ----------------------------------------------------------------------------

export async function listCourses(queryParams) {
  const { page, limit, offset, search, sortColumn, sortOrder } = parsePagination(
    queryParams,
    {
      allowedSortColumns: COURSE_SORT_COLUMNS,
      defaultSortBy: "name",
      defaultSortOrder: "ASC",
    }
  );

  const conditions = [];
  const params = [];

  if (queryParams.departmentId) {
    conditions.push("c.department_id = ?");
    params.push(Number(queryParams.departmentId));
  }
  if (queryParams.degreeLevel) {
    conditions.push("c.degree_level = ?");
    params.push(queryParams.degreeLevel);
  }
  if (search) {
    conditions.push("(c.code LIKE ? OR c.name LIKE ? OR d.name LIKE ?)");
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [countRow] = await query(
    `SELECT COUNT(*) AS total
     FROM courses c
     INNER JOIN departments d ON d.id = c.department_id
     ${whereClause}`,
    params
  );

  const items = await query(
    `SELECT
       c.id,
       c.department_id AS departmentId,
       d.name AS departmentName,
       d.code AS departmentCode,
       c.code,
       c.name,
       c.degree_level AS degreeLevel,
       c.duration_years AS durationYears,
       c.total_semesters AS totalSemesters,
       (SELECT COUNT(*) FROM semesters sem WHERE sem.course_id = c.id) AS configuredSemesters,
       (SELECT COUNT(*) FROM students s WHERE s.course_id = c.id) AS studentsCount,
       c.created_at AS createdAt
     FROM courses c
     INNER JOIN departments d ON d.id = c.department_id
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

export async function createCourse({
  departmentId,
  code,
  name,
  degreeLevel,
  durationYears,
  totalSemesters,
  autoGenerateSemesters = true,
  actorUserId,
  ipAddress,
  userAgent,
}) {
  const newCourseId = await withTransaction(async (conn) => {
    const [deptRows] = await conn.execute(
      `SELECT id FROM departments WHERE id = ? LIMIT 1`,
      [departmentId]
    );
    if (deptRows.length === 0) {
      throw new AppError(400, "Selected department does not exist.");
    }

    const [result] = await conn.execute(
      `INSERT INTO courses (department_id, code, name, degree_level, duration_years, total_semesters)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [departmentId, code, name, degreeLevel, durationYears, totalSemesters]
    );

    const courseId = result.insertId;

    if (autoGenerateSemesters) {
      for (let num = 1; num <= totalSemesters; num += 1) {
        await conn.execute(
          `INSERT INTO semesters (course_id, semester_number, name)
           VALUES (?, ?, ?)`,
          [courseId, num, `Semester ${num}`]
        );
      }
    }

    await recordAuditLog({
      userId: actorUserId,
      action: "COURSE_CREATED",
      entityType: "course",
      entityId: courseId,
      ipAddress,
      userAgent,
      details: { code, name, totalSemesters, autoGenerateSemesters },
      connection: conn,
      throwOnError: true,
    });

    return courseId;
  });

  const [created] = await query(
    `SELECT c.id, c.department_id AS departmentId, d.name AS departmentName,
            c.code, c.name, c.degree_level AS degreeLevel,
            c.duration_years AS durationYears, c.total_semesters AS totalSemesters
     FROM courses c
     INNER JOIN departments d ON d.id = c.department_id
     WHERE c.id = ?`,
    [newCourseId]
  );
  return created;
}

export async function updateCourse({
  id,
  data,
  actorUserId,
  ipAddress,
  userAgent,
}) {
  const [existing] = await query(`SELECT * FROM courses WHERE id = ? LIMIT 1`, [id]);
  if (!existing) {
    throw new AppError(404, "Course not found.");
  }

  const nextDeptId = data.departmentId ?? existing.department_id;
  const nextCode = data.code ?? existing.code;
  const nextName = data.name ?? existing.name;
  const nextDegree = data.degreeLevel ?? existing.degree_level;
  const nextDuration = data.durationYears ?? existing.duration_years;
  const nextTotalSem = data.totalSemesters ?? existing.total_semesters;

  await query(
    `UPDATE courses
     SET department_id = ?, code = ?, name = ?, degree_level = ?,
         duration_years = ?, total_semesters = ?
     WHERE id = ?`,
    [nextDeptId, nextCode, nextName, nextDegree, nextDuration, nextTotalSem, id]
  );

  await recordAuditLog({
    userId: actorUserId,
    action: "COURSE_UPDATED",
    entityType: "course",
    entityId: id,
    ipAddress,
    userAgent,
    details: { code: nextCode, name: nextName },
  });

  const [updated] = await query(
    `SELECT c.id, c.department_id AS departmentId, d.name AS departmentName,
            c.code, c.name, c.degree_level AS degreeLevel,
            c.duration_years AS durationYears, c.total_semesters AS totalSemesters
     FROM courses c
     INNER JOIN departments d ON d.id = c.department_id
     WHERE c.id = ?`,
    [id]
  );
  return updated;
}

export async function deleteCourse({ id, actorUserId, ipAddress, userAgent }) {
  const [existing] = await query(
    `SELECT id, code, name FROM courses WHERE id = ? LIMIT 1`,
    [id]
  );
  if (!existing) {
    throw new AppError(404, "Course not found.");
  }

  await query(`DELETE FROM courses WHERE id = ?`, [id]);
  await recordAuditLog({
    userId: actorUserId,
    action: "COURSE_DELETED",
    entityType: "course",
    entityId: id,
    ipAddress,
    userAgent,
    details: { code: existing.code, name: existing.name },
  });
}

export async function listCourseSemesters(courseId) {
  const [course] = await query(
    `SELECT id, code, name, total_semesters AS totalSemesters FROM courses WHERE id = ? LIMIT 1`,
    [courseId]
  );
  if (!course) {
    throw new AppError(404, "Course not found.");
  }

  const semesters = await query(
    `SELECT id, course_id AS courseId, semester_number AS semesterNumber, name, created_at AS createdAt
     FROM semesters
     WHERE course_id = ?
     ORDER BY semester_number ASC`,
    [courseId]
  );

  return { course, semesters };
}

export async function createCourseSemester({
  courseId,
  semesterNumber,
  name,
  actorUserId,
  ipAddress,
  userAgent,
}) {
  const [course] = await query(`SELECT id FROM courses WHERE id = ? LIMIT 1`, [courseId]);
  if (!course) {
    throw new AppError(404, "Course not found.");
  }

  const result = await query(
    `INSERT INTO semesters (course_id, semester_number, name) VALUES (?, ?, ?)`,
    [courseId, semesterNumber, name]
  );

  await recordAuditLog({
    userId: actorUserId,
    action: "SEMESTER_CREATED",
    entityType: "semester",
    entityId: result.insertId,
    ipAddress,
    userAgent,
    details: { courseId, semesterNumber, name },
  });

  const [created] = await query(
    `SELECT id, course_id AS courseId, semester_number AS semesterNumber, name
     FROM semesters WHERE id = ?`,
    [result.insertId]
  );
  return created;
}

export async function deleteSemester({ id, actorUserId, ipAddress, userAgent }) {
  const [existing] = await query(
    `SELECT id, course_id AS courseId, semester_number AS semesterNumber, name
     FROM semesters WHERE id = ? LIMIT 1`,
    [id]
  );
  if (!existing) {
    throw new AppError(404, "Semester not found.");
  }

  await query(`DELETE FROM semesters WHERE id = ?`, [id]);
  await recordAuditLog({
    userId: actorUserId,
    action: "SEMESTER_DELETED",
    entityType: "semester",
    entityId: id,
    ipAddress,
    userAgent,
    details: existing,
  });
}
