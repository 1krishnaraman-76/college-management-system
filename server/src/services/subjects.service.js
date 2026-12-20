import { query } from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";
import { recordAuditLog } from "./audit.service.js";

const SUBJECT_SORT_COLUMNS = {
  id: "s.id",
  code: "s.code",
  name: "s.name",
  credits: "s.credits",
  createdAt: "s.created_at",
};

export async function listSubjects(queryParams) {
  const { page, limit, offset, search, sortColumn, sortOrder } = parsePagination(
    queryParams,
    {
      allowedSortColumns: SUBJECT_SORT_COLUMNS,
      defaultSortBy: "name",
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
    conditions.push("s.semester_id = ?");
    params.push(Number(queryParams.semesterId));
  }
  if (search) {
    conditions.push("(s.code LIKE ? OR s.name LIKE ? OR c.name LIKE ?)");
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [countRow] = await query(
    `SELECT COUNT(*) AS total
     FROM subjects s
     INNER JOIN courses c ON c.id = s.course_id
     ${whereClause}`,
    params
  );

  const items = await query(
    `SELECT
       s.id,
       s.department_id AS departmentId,
       d.code AS departmentCode,
       d.name AS departmentName,
       s.course_id AS courseId,
       c.code AS courseCode,
       c.name AS courseName,
       s.semester_id AS semesterId,
       sem.semester_number AS semesterNumber,
       sem.name AS semesterName,
       s.code,
       s.name,
       s.credits,
       s.subject_type AS subjectType,
       s.created_at AS createdAt
     FROM subjects s
     INNER JOIN departments d ON d.id = s.department_id
     INNER JOIN courses c ON c.id = s.course_id
     INNER JOIN semesters sem ON sem.id = s.semester_id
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

export async function createSubject({
  departmentId,
  courseId,
  semesterId,
  code,
  name,
  credits = 3,
  subjectType = "theory",
  actorUserId,
  ipAddress,
  userAgent,
}) {
  const result = await query(
    `INSERT INTO subjects (department_id, course_id, semester_id, code, name, credits, subject_type)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [departmentId, courseId, semesterId, code, name, credits, subjectType]
  );

  await recordAuditLog({
    userId: actorUserId,
    action: "SUBJECT_CREATED",
    entityType: "subject",
    entityId: result.insertId,
    ipAddress,
    userAgent,
    details: { code, name, courseId, semesterId },
  });

  const [created] = await query(
    `SELECT s.*, d.code AS departmentCode, c.name AS courseName, sem.name AS semesterName
     FROM subjects s
     INNER JOIN departments d ON d.id = s.department_id
     INNER JOIN courses c ON c.id = s.course_id
     INNER JOIN semesters sem ON sem.id = s.semester_id
     WHERE s.id = ?`,
    [result.insertId]
  );
  return created;
}

export async function updateSubject({ id, data, actorUserId, ipAddress, userAgent }) {
  const [existing] = await query(`SELECT * FROM subjects WHERE id = ? LIMIT 1`, [id]);
  if (!existing) {
    throw new AppError(404, "Subject not found.");
  }

  await query(
    `UPDATE subjects
     SET department_id = ?, course_id = ?, semester_id = ?,
         code = ?, name = ?, credits = ?, subject_type = ?
     WHERE id = ?`,
    [
      data.departmentId ?? existing.department_id,
      data.courseId ?? existing.course_id,
      data.semesterId ?? existing.semester_id,
      data.code ?? existing.code,
      data.name ?? existing.name,
      data.credits ?? existing.credits,
      data.subjectType ?? existing.subject_type,
      id,
    ]
  );

  await recordAuditLog({
    userId: actorUserId,
    action: "SUBJECT_UPDATED",
    entityType: "subject",
    entityId: id,
    ipAddress,
    userAgent,
    details: data,
  });

  const [updated] = await query(`SELECT * FROM subjects WHERE id = ?`, [id]);
  return updated;
}

export async function deleteSubject({ id, actorUserId, ipAddress, userAgent }) {
  const [existing] = await query(
    `SELECT id, code, name FROM subjects WHERE id = ? LIMIT 1`,
    [id]
  );
  if (!existing) {
    throw new AppError(404, "Subject not found.");
  }

  await query(`DELETE FROM subjects WHERE id = ?`, [id]);
  await recordAuditLog({
    userId: actorUserId,
    action: "SUBJECT_DELETED",
    entityType: "subject",
    entityId: id,
    ipAddress,
    userAgent,
    details: existing,
  });
}
