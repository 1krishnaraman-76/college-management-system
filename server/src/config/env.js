import dotenv from "dotenv";

dotenv.config();

/**
 * Centralized environment configuration.
 * Keeping all env reads in one place makes missing variables easy to catch.
 */
export const env = {
  NODE_ENV: process.env.NODE_ENV || "development",
  PORT: Number(process.env.PORT) || 5000,
  CLIENT_URL: process.env.CLIENT_URL || "http://localhost:5173",
  APP_NAME: process.env.APP_NAME || "College Management System ERP",
  API_PREFIX: process.env.API_PREFIX || "/api/v1",
  SERVE_CLIENT: process.env.SERVE_CLIENT === "true",
  DB: {
    HOST: process.env.DB_HOST || "127.0.0.1",
    PORT: Number(process.env.DB_PORT) || 3306,
    USER: process.env.DB_USER || "root",
    PASSWORD: process.env.DB_PASSWORD ?? "",
    NAME: process.env.DB_NAME || "college_erp",
    CONNECTION_LIMIT: Number(process.env.DB_CONNECTION_LIMIT) || 10,
    ALLOW_PUBLIC_KEY_RETRIEVAL:
      process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL !== undefined
        ? process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === "true"
        : (process.env.NODE_ENV || "development") !== "production",
    SSL: process.env.DB_SSL === "true",
    SSL_CA: process.env.DB_SSL_CA
      ? process.env.DB_SSL_CA.replace(/\\n/g, "\n")
      : undefined,
    SSL_REJECT_UNAUTHORIZED: process.env.DB_SSL_REJECT_UNAUTHORIZED === "true",
  },
  JWT: {
    SECRET: process.env.JWT_SECRET || "dev_only_change_me_in_server_env_64_chars_minimum",
    EXPIRES_IN: process.env.JWT_EXPIRES_IN || "1d",
    COOKIE_NAME: process.env.AUTH_COOKIE_NAME || "cms_access_token",
    COOKIE_SAME_SITE:
      process.env.AUTH_COOKIE_SAME_SITE ||
      ((process.env.NODE_ENV || "development") === "production" ? "none" : "lax"),
  },
  SECURITY: {
    BCRYPT_SALT_ROUNDS: Number(process.env.BCRYPT_SALT_ROUNDS) || 12,
  },
};
