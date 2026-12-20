/**
 * Wraps an async Express route handler or controller so any rejected promise
 * is automatically forwarded to the centralized errorHandler middleware.
 *
 * @param {Function} fn - Async Express controller (req, res, next)
 * @returns {Function} Express middleware function
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
