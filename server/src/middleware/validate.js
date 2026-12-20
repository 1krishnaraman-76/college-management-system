import { AppError } from "../utils/AppError.js";

/**
 * Formats Zod validation issues into clean field/message objects.
 */
function formatZodIssues(error, target) {
  const issues = error?.issues || error?.errors || [];
  return issues.map((issue) => ({
    location: target,
    field: issue.path?.length ? issue.path.join(".") : target,
    message: issue.message,
    code: issue.code,
  }));
}

/**
 * Validates `req.body`, `req.query`, and/or `req.params` using Zod schemas.
 * Attaches parsed/coerced data back onto `req.validated` (and `req[target]`).
 *
 * @param {object} schemas
 * @param {import("zod").ZodType} [schemas.body]
 * @param {import("zod").ZodType} [schemas.query]
 * @param {import("zod").ZodType} [schemas.params]
 */
export function validate(schemas = {}) {
  return (req, _res, next) => {
    const errors = [];
    req.validated = req.validated || {};

    for (const target of ["params", "query", "body"]) {
      const schema = schemas[target];
      if (!schema) continue;

      const result = schema.safeParse(req[target]);
      if (!result.success) {
        errors.push(...formatZodIssues(result.error, target));
      } else {
        req.validated[target] = result.data;
        try {
          req[target] = result.data;
        } catch {
          // Ignore if req[target] is read-only; handlers can read req.validated[target]
        }
      }
    }

    if (errors.length > 0) {
      return next(new AppError(400, "Validation failed", errors));
    }

    return next();
  };
}
