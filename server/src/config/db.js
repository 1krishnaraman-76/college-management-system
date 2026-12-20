import mysql from "mysql2/promise";
import { env } from "./env.js";

export function buildSslOptions() {
  if (!env.DB.SSL) return undefined;
  if (env.DB.SSL_CA) {
    return {
      ca: env.DB.SSL_CA,
      rejectUnauthorized: true,
    };
  }
  return {
    rejectUnauthorized: env.DB.SSL_REJECT_UNAUTHORIZED,
  };
}

/**
 * Shared MySQL connection pool using parameterized queries to prevent SQL injection.
 */
export const pool = mysql.createPool({
  host: env.DB.HOST,
  port: env.DB.PORT,
  user: env.DB.USER,
  password: env.DB.PASSWORD,
  database: env.DB.NAME,
  waitForConnections: true,
  connectionLimit: env.DB.CONNECTION_LIMIT,
  queueLimit: 0,
  connectTimeout: 20000,
  timezone: "Z",
  allowPublicKeyRetrieval: env.DB.ALLOW_PUBLIC_KEY_RETRIEVAL,
  ...(env.DB.SSL ? { ssl: buildSslOptions() } : {}),
});

/**
 * Executes a parameterized SQL query and returns the result rows.
 */
export async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/**
 * Runs multiple database operations inside an atomic MySQL transaction.
 * Automatically commits on success or rolls back on any error.
 */
export async function withTransaction(callback) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Safely checks whether MySQL is reachable and returns version/latency telemetry.
 */
export async function testDbConnection() {
  const start = Date.now();
  try {
    const [rows] = await pool.query("SELECT VERSION() AS version, DATABASE() AS dbName");
    const info = rows[0] || {};
    return {
      status: "connected",
      engine: "MySQL",
      version: info.version || "unknown",
      database: info.dbName || env.DB.NAME,
      host: `${env.DB.HOST}:${env.DB.PORT}`,
      latencyMs: Date.now() - start,
    };
  } catch (error) {
    return {
      status: "disconnected",
      engine: "MySQL",
      database: env.DB.NAME,
      host: `${env.DB.HOST}:${env.DB.PORT}`,
      error: error.code ? `${error.code}: ${error.message}` : error.message,
    };
  }
}
