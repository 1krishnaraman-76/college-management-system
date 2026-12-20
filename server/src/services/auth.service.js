import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { query, withTransaction } from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { signAuthToken } from "../utils/jwt.js";
import { recordAuditLog } from "./audit.service.js";

/**
 * Fetches roles, role display names, and flattened permission codes for a user ID.
 */
async function loadUserAccessControl(userId) {
  const roleRows = await query(
    `SELECT r.id, r.name, r.slug
     FROM user_roles ur
     INNER JOIN roles r ON r.id = ur.role_id
     WHERE ur.user_id = ?
     ORDER BY r.id ASC`,
    [userId]
  );

  const permRows = await query(
    `SELECT DISTINCT p.code
     FROM user_roles ur
     INNER JOIN role_permissions rp ON rp.role_id = ur.role_id
     INNER JOIN permissions p ON p.id = rp.permission_id
     WHERE ur.user_id = ?
     ORDER BY p.code ASC`,
    [userId]
  );

  return {
    roles: roleRows.map((r) => r.slug),
    roleDetails: roleRows,
    permissions: permRows.map((p) => p.code),
  };
}

function formatUserProfile(row, access) {
  return {
    id: row.id,
    email: row.email,
    firstName: row.firstName,
    lastName: row.lastName,
    fullName: `${row.firstName} ${row.lastName}`.trim(),
    phone: row.phone,
    avatarUrl: row.avatarUrl,
    isActive: Boolean(row.isActive),
    lastLoginAt: row.lastLoginAt,
    createdAt: row.createdAt,
    roles: access.roles,
    roleDetails: access.roleDetails,
    primaryRole: access.roleDetails[0] || null,
    permissions: access.permissions,
  };
}

/**
 * Loads an active user session (used by authenticate middleware and /auth/me).
 */
export async function getUserSessionById(userId) {
  const [userRow] = await query(
    `SELECT
       id,
       email,
       first_name AS firstName,
       last_name AS lastName,
       phone,
       avatar_url AS avatarUrl,
       is_active AS isActive,
       last_login_at AS lastLoginAt,
       created_at AS createdAt
     FROM users
     WHERE id = ?
     LIMIT 1`,
    [userId]
  );

  if (!userRow) return null;

  const access = await loadUserAccessControl(userRow.id);
  return formatUserProfile(userRow, access);
}

/**
 * Authenticates a user with email & password, logs the event, and issues a JWT.
 */
export async function loginWithPassword({ email, password, ipAddress, userAgent }) {
  const [userRow] = await query(
    `SELECT
       id,
       email,
       password_hash AS passwordHash,
       first_name AS firstName,
       last_name AS lastName,
       phone,
       avatar_url AS avatarUrl,
       is_active AS isActive,
       last_login_at AS lastLoginAt,
       created_at AS createdAt
     FROM users
     WHERE email = ?
     LIMIT 1`,
    [email]
  );

  if (!userRow) {
    await recordAuditLog({
      action: "USER_LOGIN_FAILED",
      entityType: "auth",
      ipAddress,
      userAgent,
      details: { email, reason: "user_not_found" },
    });
    throw new AppError(401, "Invalid email or password.");
  }

  if (!userRow.isActive) {
    await recordAuditLog({
      userId: userRow.id,
      action: "USER_LOGIN_BLOCKED",
      entityType: "user",
      entityId: userRow.id,
      ipAddress,
      userAgent,
      details: { reason: "inactive_account" },
    });
    throw new AppError(403, "Your account has been deactivated. Contact an administrator.");
  }

  const passwordValid = await bcrypt.compare(password, userRow.passwordHash);
  if (!passwordValid) {
    await recordAuditLog({
      userId: userRow.id,
      action: "USER_LOGIN_FAILED",
      entityType: "user",
      entityId: userRow.id,
      ipAddress,
      userAgent,
      details: { reason: "invalid_password" },
    });
    throw new AppError(401, "Invalid email or password.");
  }

  await query(`UPDATE users SET last_login_at = NOW() WHERE id = ?`, [userRow.id]);

  const access = await loadUserAccessControl(userRow.id);
  const user = formatUserProfile(
    { ...userRow, lastLoginAt: new Date().toISOString() },
    access
  );
  const token = signAuthToken({ userId: user.id, roles: user.roles });

  await recordAuditLog({
    userId: user.id,
    action: "USER_LOGIN",
    entityType: "user",
    entityId: user.id,
    ipAddress,
    userAgent,
    details: { roles: user.roles },
  });

  return { user, token };
}

/**
 * Updates the authenticated user's password after verifying their current password.
 */
export async function changePassword({
  userId,
  currentPassword,
  newPassword,
  ipAddress,
  userAgent,
}) {
  const [userRow] = await query(
    `SELECT id, password_hash AS passwordHash FROM users WHERE id = ? LIMIT 1`,
    [userId]
  );

  if (!userRow) {
    throw new AppError(404, "User account not found.");
  }

  const matches = await bcrypt.compare(currentPassword, userRow.passwordHash);
  if (!matches) {
    throw new AppError(400, "Current password is incorrect.");
  }

  const newHash = await bcrypt.hash(newPassword, env.SECURITY.BCRYPT_SALT_ROUNDS);
  await query(`UPDATE users SET password_hash = ? WHERE id = ?`, [newHash, userId]);

  await recordAuditLog({
    userId,
    action: "PASSWORD_CHANGED",
    entityType: "user",
    entityId: userId,
    ipAddress,
    userAgent,
  });
}

/**
 * Creates a new user and assigns their initial role inside an atomic MySQL transaction.
 * Restricted to Super Admin / College Admin.
 */
export async function createUserAccount({
  email,
  password,
  firstName,
  lastName,
  phone = null,
  roleSlug,
  actorUserId,
  ipAddress,
  userAgent,
}) {
  const passwordHash = await bcrypt.hash(password, env.SECURITY.BCRYPT_SALT_ROUNDS);

  const createdUserId = await withTransaction(async (conn) => {
    const [existing] = await conn.execute(
      `SELECT id FROM users WHERE email = ? LIMIT 1`,
      [email]
    );
    if (existing.length > 0) {
      throw new AppError(409, "A user with this email already exists.");
    }

    const [roleRows] = await conn.execute(
      `SELECT id FROM roles WHERE slug = ? LIMIT 1`,
      [roleSlug]
    );
    if (roleRows.length === 0) {
      throw new AppError(400, `Role "${roleSlug}" does not exist. Run db:seed first.`);
    }

    const [insertResult] = await conn.execute(
      `INSERT INTO users (email, password_hash, first_name, last_name, phone, is_active)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [email, passwordHash, firstName, lastName, phone || null]
    );

    const newUserId = insertResult.insertId;
    await conn.execute(
      `INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)`,
      [newUserId, roleRows[0].id]
    );

    await recordAuditLog({
      userId: actorUserId,
      action: "USER_CREATED",
      entityType: "user",
      entityId: newUserId,
      ipAddress,
      userAgent,
      details: { email, roleSlug },
      connection: conn,
      throwOnError: true,
    });

    return newUserId;
  });

  return getUserSessionById(createdUserId);
}

/**
 * Returns live role-scoped summary & recent personal audit events from MySQL
 * for the signed-in user's dashboard.
 */
export async function getRoleDashboardSummary(user) {
  const recentAudit = await query(
    `SELECT id, action, entity_type AS entityType, ip_address AS ipAddress, created_at AS createdAt
     FROM audit_logs
     WHERE user_id = ?
     ORDER BY created_at DESC, id DESC
     LIMIT 8`,
    [user.id]
  );

  const [roleStatsRow] = await query(
    `SELECT COUNT(*) AS totalRoles,
            (SELECT COUNT(*) FROM permissions) AS totalSystemPermissions
     FROM roles`
  );

  return {
    user,
    stats: {
      assignedRolesCount: user.roles.length,
      grantedPermissionsCount: user.permissions.length,
      totalSystemRoles: Number(roleStatsRow?.totalRoles || 0),
      totalSystemPermissions: Number(roleStatsRow?.totalSystemPermissions || 0),
    },
    recentActivity: recentAudit,
  };
}
