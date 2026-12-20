import { query, testDbConnection } from "../config/db.js";
import { env } from "../config/env.js";

/**
 * Inspects live MySQL schema tables and seeded RBAC counts for Phase 3 verification.
 */
export async function getDatabaseStatus() {
  const connection = await testDbConnection();

  if (connection.status !== "connected") {
    return {
      connection,
      tableCount: 0,
      tables: [],
      roles: [],
      permissionsCount: 0,
    };
  }

  const tables = await query(
    `SELECT
       table_name AS tableName,
       engine,
       table_rows AS estimatedRows,
       create_time AS createdAt
     FROM information_schema.tables
     WHERE table_schema = ?
     ORDER BY table_name ASC`,
    [env.DB.NAME]
  );

  let roles = [];
  let permissionsCount = 0;

  const hasRolesTable = tables.some((t) => t.tableName === "roles");
  const hasPermsTable = tables.some((t) => t.tableName === "permissions");

  if (hasRolesTable) {
    roles = await query(
      `SELECT id, name, slug, description FROM roles ORDER BY id ASC`
    );
  }

  if (hasPermsTable) {
    const rows = await query(`SELECT COUNT(*) AS total FROM permissions`);
    permissionsCount = Number(rows[0]?.total || 0);
  }

  return {
    connection,
    tableCount: tables.length,
    tables,
    roles,
    permissionsCount,
  };
}
