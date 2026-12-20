import { env } from "../config/env.js";
import { testDbConnection } from "../config/db.js";

/**
 * Computes runtime health diagnostics for the API server and MySQL pool.
 */
export async function getHealthStatus() {
  const uptimeSeconds = Math.floor(process.uptime());
  const database = await testDbConnection();

  return {
    service: env.APP_NAME,
    status: "healthy",
    environment: env.NODE_ENV,
    apiPrefix: env.API_PREFIX,
    uptimeSeconds,
    timestamp: new Date().toISOString(),
    nodeVersion: process.version,
    database,
  };
}
