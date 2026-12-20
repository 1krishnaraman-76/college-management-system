/**
 * Parses pagination, search, and safe sorting parameters from req.query.
 *
 * Uses an explicit column allowlist (`allowedSortColumns`) so user-supplied
 * `sortBy` values can never inject arbitrary SQL into ORDER BY clauses.
 *
 * @param {object} queryParams - Express req.query object
 * @param {object} options
 * @param {Record<string, string>} [options.allowedSortColumns] - Map of API sort keys to SQL column names
 * @param {string} [options.defaultSortBy] - Default API sort key
 * @param {string} [options.defaultSortOrder] - 'ASC' or 'DESC'
 * @param {number} [options.defaultLimit] - Default page size
 * @param {number} [options.maxLimit] - Maximum allowed page size
 */
export function parsePagination(
  queryParams = {},
  {
    allowedSortColumns = { id: "id", createdAt: "created_at" },
    defaultSortBy = "id",
    defaultSortOrder = "DESC",
    defaultLimit = 10,
    maxLimit = 100,
  } = {}
) {
  const rawPage = Number.parseInt(queryParams.page, 10);
  const rawLimit = Number.parseInt(queryParams.limit, 10);

  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(rawLimit, maxLimit)
      : defaultLimit;

  const offset = (page - 1) * limit;
  const search = typeof queryParams.search === "string" ? queryParams.search.trim() : "";

  const requestedSortBy = typeof queryParams.sortBy === "string" ? queryParams.sortBy.trim() : "";
  const sortBy = Object.hasOwn(allowedSortColumns, requestedSortBy)
    ? requestedSortBy
    : defaultSortBy;
  const sortColumn = allowedSortColumns[sortBy] || Object.values(allowedSortColumns)[0] || "id";

  const rawOrder =
    typeof queryParams.sortOrder === "string" ? queryParams.sortOrder.trim().toUpperCase() : "";
  const sortOrder =
    rawOrder === "ASC" || rawOrder === "DESC"
      ? rawOrder
      : defaultSortOrder.toUpperCase() === "ASC"
      ? "ASC"
      : "DESC";

  return {
    page,
    limit,
    offset,
    search,
    sortBy,
    sortColumn,
    sortOrder,
  };
}

/**
 * Builds consistent pagination metadata for list API responses.
 *
 * @param {object} params
 * @param {number} params.total - Total matching records
 * @param {number} params.page - Current 1-based page number
 * @param {number} params.limit - Page size
 */
export function buildPaginationMeta({ total, page, limit }) {
  const totalItems = Number(total) || 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / limit));

  return {
    total: totalItems,
    page,
    limit,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}
