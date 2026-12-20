import { pool, query } from "../config/db.js";

/**
 * Records an audit trail entry into `audit_logs`.
 * Designed to never break the main user request if logging fails,
 * unless a caller passes a transaction `connection` and opts into strict mode.
 *
 * @param {object} entry
 * @param {number|null} [entry.userId]
 * @param {string} entry.action - e.g. 'USER_LOGIN', 'STUDENT_CREATED'
 * @param {string} entry.entityType - e.g. 'user', 'student', 'fee_payment'
 * @param {string|number|null} [entry.entityId]
 * @param {string|null} [entry.ipAddress]
 * @param {string|null} [entry.userAgent]
 * @param {object|null} [entry.details]
 * @param {object|null} [entry.connection] - Optional MySQL transaction connection
 * @param {boolean} [entry.throwOnError=false]
 */
export async function recordAuditLog({
  userId = null,
  action,
  entityType,
  entityId = null,
  ipAddress = null,
  userAgent = null,
  details = null,
  connection = null,
  throwOnError = false,
}) {
  const sql = `
    INSERT INTO audit_logs (
      user_id,
      action,
      entity_type,
      entity_id,
      ip_address,
      user_agent,
      details_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `;

  const params = [
    userId,
    action,
    entityType,
    entityId !== null && entityId !== undefined ? String(entityId) : null,
    ipAddress ? String(ipAddress).slice(0, 45) : null,
    userAgent ? String(userAgent).slice(0, 255) : null,
    details ? JSON.stringify(details) : null,
  ];

  try {
    const executor = connection || pool;
    const [result] = await executor.execute(sql, params);
    return result.insertId;
  } catch (error) {
    if (throwOnError) {
      throw error;
    }
    console.error("[AuditLog] Failed to record audit event:", error.message);
    return null;
  }
}

/**
 * Extracts client IP and user-agent safely from an Express request.
 *
 * @param {import("express").Request} req
 */
export function extractRequestContext(req) {
  const forwardedFor = req.headers["x-forwarded-for"];
  const ipAddress =
    typeof forwardedFor === "string"
      ? forwardedFor.split(",")[0].trim()
      : req.ip || req.socket?.remoteAddress || null;

  return {
    ipAddress,
    userAgent: req.get("user-agent") || null,
  };
}

/**
 * Lists recent audit logs with pagination and optional action/entity filters.
 */
export async function listAuditLogs({
  limit = 20,
  offset = 0,
  action = "",
  entityType = "",
} = {}) {
  const conditions = [];
  const params = [];

  if (action) {
    conditions.push("al.action = ?");
    params.push(action);
  }
  if (entityType) {
    conditions.push("al.entity_type = ?");
    params.push(entityType);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const [countRow] = await query(
    `SELECT COUNT(*) AS total FROM audit_logs al ${whereClause}`,
    params
  );

  const rows = await query(
    `SELECT
       al.id,
       al.user_id AS userId,
       al.action,
       al.entity_type AS entityType,
       al.entity_id AS entityId,
       al.ip_address AS ipAddress,
       al.details_json AS details,
       al.created_at AS createdAt
     FROM audit_logs al
     ${whereClause}
     ORDER BY al.created_at DESC, al.id DESC
     LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)]
  );

  return {
    total: Number(countRow?.total || 0),
    rows,
  };
}
