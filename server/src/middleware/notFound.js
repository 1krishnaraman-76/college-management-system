import { AppError } from "../utils/AppError.js";

/**
 * Handles requests to undefined API routes by forwarding a 404 AppError.
 */
export function notFound(req, _res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}
