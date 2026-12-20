import multer from "multer";
import { env } from "../config/env.js";

/**
 * Translates well-known infrastructure errors (JSON parse, Multer, MySQL)
 * into clean HTTP status codes without leaking internal SQL or stack details.
 */
function normalizeError(err) {
  // Malformed JSON request body from express.json()
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return { statusCode: 400, message: "Malformed JSON in request body", errors: [] };
  }

  // Multer file upload constraint errors
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return { statusCode: 400, message: "Uploaded file exceeds maximum allowed size", errors: [] };
    }
    if (err.code === "LIMIT_FILE_COUNT") {
      return { statusCode: 400, message: "Too many files uploaded in one request", errors: [] };
    }
    return { statusCode: 400, message: err.message || "File upload error", errors: [] };
  }

  // MySQL operational errors
  if (err?.code === "ER_DUP_ENTRY") {
    return { statusCode: 409, message: "A record with this unique value already exists", errors: [] };
  }
  if (err?.code === "ER_NO_REFERENCED_ROW_2") {
    return { statusCode: 400, message: "Referenced parent record does not exist", errors: [] };
  }
  if (err?.code === "ER_ROW_IS_REFERENCED_2") {
    return {
      statusCode: 409,
      message: "Cannot delete record because other records depend on it",
      errors: [],
    };
  }
  if (err?.code === "ECONNREFUSED" || err?.code === "ETIMEDOUT") {
    return {
      statusCode: 503,
      message: "Database service is currently unavailable",
      errors: [],
    };
  }

  return {
    statusCode: err.statusCode || 500,
    message: err.message || "Internal Server Error",
    errors: Array.isArray(err.errors) ? err.errors : [],
  };
}

/**
 * Centralized Express error-handling middleware.
 * Prevents leaking stack traces in production.
 */
export function errorHandler(err, _req, res, _next) {
  const { statusCode, message, errors } = normalizeError(err);

  const payload = {
    success: false,
    statusCode,
    message,
  };

  if (errors.length > 0) {
    payload.errors = errors;
  }

  if (env.NODE_ENV === "development" && err?.stack) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
}
