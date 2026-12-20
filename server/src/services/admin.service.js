import { query, withTransaction } from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { buildPaginationMeta, parsePagination } from "../utils/pagination.js";
import { recordAuditLog } from "./audit.service.js";

const USER_SORT_COLUMNS = {
  id: "u.id",
  email: "u.email",
  firstName: "u.first_name",
  lastName: "u.last_name",
  createdAt: "u.created_at",
  lastLoginAt: "u.last_login_at",
};

/**
 * Aggregates live institution-wide metrics, fee totals, attendance summary,
 * department breakdown, recent admissions, and audit logs for the Admin Dashboard.
 */
export async function getAdminOverview() {
  const [counts] = await query(`
    SELECT
      (SELECT COUNT(*) FROM users WHERE is_active = 1) AS activeUsers,
      (SELECT COUNT(*) FROM students WHERE status = 'active') AS totalStudents,
      (SELECT COUNT(*) FROM faculty WHERE status = 'active') AS totalFaculty,
      (SELECT COUNT(*) FROM departments) AS totalDepartments,
      (SELECT COUNT(*) FROM courses) AS totalCourses,
      (SELECT COUNT(*) FROM notices) AS totalNotices
  `);

  const [attendanceToday] = await query(`
    SELECT
      COUNT(*) AS markedCount,
      SUM(CASE WHEN status IN ('present', 'late') THEN 1 ELSE 0 END) AS presentCount
    FROM attendance
    WHERE attendance_date = CURDATE()
  `);

  const [feeSummary] = await query(`
    SELECT
      (SELECT COALESCE(SUM(amount_due), 0) FROM fees) AS totalDue,
      (SELECT COALESCE(SUM(amount_paid), 0) FROM payments WHERE payment_status = 'completed') AS totalPaid
  `);

  const departmentBreakdown = await query(`
    SELECT
      d.id,
      d.code AS name,
      d.name AS fullName,
      (SELECT COUNT(*) FROM courses c WHERE c.department_id = d.id) AS courses,
      (SELECT COUNT(*) FROM students s WHERE s.department_id = d.id AND s.status = 'active') AS students
    FROM departments d
    ORDER BY d.name ASC
    LIMIT 12
  `);

  const recentAdmissions = await query(`
    SELECT
      s.id,
      s.roll_number AS rollNumber,
      s.admission_date AS admissionDate,
      s.status,
      CONCAT_WS(' ', u.first_name, u.last_name) AS studentName,
      u.email,
      d.code AS departmentCode,
      c.name AS courseName
    FROM students s
    INNER JOIN users u ON u.id = s.user_id
    INNER JOIN departments d ON d.id = s.department_id
    INNER JOIN courses c ON c.id = s.course_id
    ORDER BY s.created_at DESC, s.id DESC
    LIMIT 5
  `);

  const recentAudits = await query(`
    SELECT
      al.id,
      al.action,
      al.entity_type AS entityType,
      al.entity_id AS entityId,
      al.created_at AS createdAt,
      CONCAT_WS(' ', u.first_name, u.last_name) AS actorName,
      u.email AS actorEmail
    FROM audit_logs al
    LEFT JOIN users u ON u.id = al.user_id
    ORDER BY al.created_at DESC, al.id DESC
    LIMIT 8
  `);

  const [currentYear] = await query(`
    SELECT id, name FROM academic_years WHERE is_current = 1 LIMIT 1
  `);

  const markedCount = Number(attendanceToday?.markedCount || 0);
  const presentCount = Number(attendanceToday?.presentCount || 0);
  const attendanceRate =
    markedCount > 0 ? Math.round((presentCount / markedCount) * 100) : null;

  const totalDue = Number(feeSummary?.totalDue || 0);
  const totalPaid = Number(feeSummary?.totalPaid || 0);

  return {
    kpis: {
      activeUsers: Number(counts?.activeUsers || 0),
      totalStudents: Number(counts?.totalStudents || 0),
      totalFaculty: Number(counts?.totalFaculty || 0),
      totalDepartments: Number(counts?.totalDepartments || 0),
      totalCourses: Number(counts?.totalCourses || 0),
      totalNotices: Number(counts?.totalNotices || 0),
      attendanceRate,
      attendanceMarkedToday: markedCount,
      feesTotalDue: totalDue,
      feesTotalPaid: totalPaid,
      feesPending: Math.max(0, totalDue - totalPaid),
    },
    currentAcademicYear: currentYear || null,
    departmentBreakdown,
    recentAdmissions,
    recentAudits,
  };
}

/**
 * Paginated, searchable, role-filterable list of ERP user accounts.
 */
export async function listUsers(queryParams) {
  const { page, limit, offset, search, sortColumn, sortOrder } = parsePagination(
    queryParams,
    {
      allowedSortColumns: USER_SORT_COLUMNS,
      defaultSortBy: "createdAt",
      defaultSortOrder: "DESC",
    }
  );

  const conditions = [];
  const params = [];

  if (queryParams.status === "active") {
    conditions.push("u.is_active = 1");
  } else if (queryParams.status === "inactive") {
    conditions.push("u.is_active = 0");
  }

  if (queryParams.role) {
    conditions.push(
      `EXISTS (
         SELECT 1 FROM user_roles urf
         INNER JOIN roles rf ON rf.id = urf.role_id
         WHERE urf.user_id = u.id AND rf.slug = ?
       )`
    );
    params.push(queryParams.role);
  }

  if (search) {
    conditions.push(
      "(u.email LIKE ? OR u.first_name LIKE ? OR u.last_name LIKE ? OR u.phone LIKE ?)"
    );
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern, pattern);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [countRow] = await query(
    `SELECT COUNT(*) AS total FROM users u ${whereClause}`,
    params
  );

  const items = await query(
    `SELECT
       u.id,
       u.email,
       u.first_name AS firstName,
       u.last_name AS lastName,
       CONCAT_WS(' ', u.first_name, u.last_name) AS fullName,
       u.phone,
       u.is_active AS isActive,
       u.last_login_at AS lastLoginAt,
       u.created_at AS createdAt,
       (
         SELECT GROUP_CONCAT(r.name ORDER BY r.id SEPARATOR ', ')
         FROM user_roles ur
         INNER JOIN roles r ON r.id = ur.role_id
         WHERE ur.user_id = u.id
       ) AS roleNames,
       (
         SELECT r.slug
         FROM user_roles ur
         INNER JOIN roles r ON r.id = ur.role_id
         WHERE ur.user_id = u.id
         ORDER BY r.id ASC
         LIMIT 1
       ) AS primaryRoleSlug
     FROM users u
     ${whereClause}
     ORDER BY ${sortColumn} ${sortOrder}
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return {
    items: items.map((row) => ({ ...row, isActive: Boolean(row.isActive) })),
    pagination: buildPaginationMeta({ total: countRow?.total || 0, page, limit }),
  };
}

export async function updateUserStatus({
  targetUserId,
  isActive,
  actorUserId,
  ipAddress,
  userAgent,
}) {
  if (Number(targetUserId) === Number(actorUserId) && !isActive) {
    throw new AppError(400, "You cannot deactivate your own active account.");
  }

  const [user] = await query(`SELECT id, email FROM users WHERE id = ? LIMIT 1`, [
    targetUserId,
  ]);
  if (!user) {
    throw new AppError(404, "User account not found.");
  }

  await query(`UPDATE users SET is_active = ? WHERE id = ?`, [
    isActive ? 1 : 0,
    targetUserId,
  ]);

  await recordAuditLog({
    userId: actorUserId,
    action: isActive ? "USER_ACTIVATED" : "USER_DEACTIVATED",
    entityType: "user",
    entityId: targetUserId,
    ipAddress,
    userAgent,
    details: { email: user.email, isActive },
  });

  return { id: targetUserId, email: user.email, isActive };
}

export async function updateUserPrimaryRole({
  targetUserId,
  roleSlug,
  actorUserId,
  ipAddress,
  userAgent,
}) {
  if (Number(targetUserId) === Number(actorUserId)) {
    throw new AppError(400, "You cannot change your own role from this screen.");
  }

  await withTransaction(async (conn) => {
    const [users] = await conn.execute(
      `SELECT id, email FROM users WHERE id = ? LIMIT 1`,
      [targetUserId]
    );
    if (users.length === 0) {
      throw new AppError(404, "User account not found.");
    }

    const [roles] = await conn.execute(
      `SELECT id, name, slug FROM roles WHERE slug = ? LIMIT 1`,
      [roleSlug]
    );
    if (roles.length === 0) {
      throw new AppError(400, `Role "${roleSlug}" not found.`);
    }

    await conn.execute(`DELETE FROM user_roles WHERE user_id = ?`, [targetUserId]);
    await conn.execute(
      `INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)`,
      [targetUserId, roles[0].id]
    );

    await recordAuditLog({
      userId: actorUserId,
      action: "USER_ROLE_UPDATED",
      entityType: "user",
      entityId: targetUserId,
      ipAddress,
      userAgent,
      details: { email: users[0].email, newRole: roleSlug },
      connection: conn,
      throwOnError: true,
    });
  });

  return { id: targetUserId, roleSlug };
}

// ----------------------------------------------------------------------------
// SYSTEM SETTINGS
// ----------------------------------------------------------------------------

export async function listSystemSettings() {
  return query(
    `SELECT
       s.id,
       s.setting_key AS settingKey,
       s.setting_value AS settingValue,
       s.category,
       s.description,
       s.updated_at AS updatedAt,
       CONCAT_WS(' ', u.first_name, u.last_name) AS updatedByName
     FROM system_settings s
     LEFT JOIN users u ON u.id = s.updated_by_user_id
     ORDER BY s.category ASC, s.setting_key ASC`
  );
}

export async function updateSystemSettings({
  settings,
  actorUserId,
  ipAddress,
  userAgent,
}) {
  await withTransaction(async (conn) => {
    for (const item of settings) {
      await conn.execute(
        `INSERT INTO system_settings (setting_key, setting_value, updated_by_user_id)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE
           setting_value = VALUES(setting_value),
           updated_by_user_id = VALUES(updated_by_user_id)`,
        [item.key, item.value, actorUserId]
      );
    }

    await recordAuditLog({
      userId: actorUserId,
      action: "SYSTEM_SETTINGS_UPDATED",
      entityType: "system_settings",
      ipAddress,
      userAgent,
      details: { keysUpdated: settings.map((s) => s.key) },
      connection: conn,
      throwOnError: true,
    });
  });

  return listSystemSettings();
}
