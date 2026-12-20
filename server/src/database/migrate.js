import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";
import { buildSslOptions } from "../config/db.js";
import { env } from "../config/env.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Ensures the target database exists and executes schema.sql idempotently.
 */
async function runMigration() {
  const schemaPath = path.join(__dirname, "schema.sql");
  const schemaSql = await fs.readFile(schemaPath, "utf8");

  let connection;
  try {
    connection = await mysql.createConnection({
      host: env.DB.HOST,
      port: env.DB.PORT,
      user: env.DB.USER,
      password: env.DB.PASSWORD,
      multipleStatements: true,
      connectTimeout: 20000,
      allowPublicKeyRetrieval: env.DB.ALLOW_PUBLIC_KEY_RETRIEVAL,
      ...(env.DB.SSL ? { ssl: buildSslOptions() } : {}),
    });

    try {
      await connection.query(
        `CREATE DATABASE IF NOT EXISTS \`${env.DB.NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
    } catch (createErr) {
      // Managed cloud databases (e.g. Aiven defaultdb) pre-create the database
      if (createErr.code !== "ER_DBACCESS_DENIED_ERROR") {
        throw createErr;
      }
    }
    await connection.query(`USE \`${env.DB.NAME}\``);
    await connection.query(schemaSql);

    const [tables] = await connection.query("SHOW TABLES");
    console.log(
      `[DB Migrate] Success! Database "${env.DB.NAME}" now has ${tables.length} tables.`
    );
  } catch (error) {
    console.error("[DB Migrate] Failed:", error.message);
    if (error.code === "ER_ACCESS_DENIED_ERROR") {
      console.error(
        "Hint: Check DB_USER and DB_PASSWORD in server/.env to match your MySQL credentials."
      );
    } else if (error.code === "ECONNREFUSED") {
      console.error(
        `Hint: Make sure MySQL Server is running on ${env.DB.HOST}:${env.DB.PORT}.`
      );
    }
    process.exitCode = 1;
  } finally {
    if (connection) await connection.end();
  }
}

runMigration();
