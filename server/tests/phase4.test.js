import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { buildPaginationMeta, parsePagination } from "../src/utils/pagination.js";
import { sanitizeFilename } from "../src/middleware/upload.js";
import { validate } from "../src/middleware/validate.js";
import { idParamSchema } from "../src/validators/common.validator.js";

describe("Phase 4 Utilities & Middleware", () => {
  it("parsePagination enforces limits and prevents arbitrary SQL sort columns", () => {
    const parsed = parsePagination(
      { page: "2", limit: "500", search: "  admin ", sortBy: "evil; DROP TABLE users", sortOrder: "asc" },
      { allowedSortColumns: { id: "id", name: "name" }, defaultSortBy: "id" }
    );

    assert.equal(parsed.page, 2);
    assert.equal(parsed.limit, 100);
    assert.equal(parsed.offset, 100);
    assert.equal(parsed.search, "admin");
    assert.equal(parsed.sortBy, "id");
    assert.equal(parsed.sortColumn, "id");
    assert.equal(parsed.sortOrder, "ASC");
  });

  it("buildPaginationMeta computes page counts and navigation flags", () => {
    const meta = buildPaginationMeta({ total: 25, page: 2, limit: 10 });
    assert.deepEqual(meta, {
      total: 25,
      page: 2,
      limit: 10,
      totalPages: 3,
      hasNextPage: true,
      hasPrevPage: true,
    });
  });

  it("sanitizeFilename strips path traversal and unsafe characters", () => {
    assert.equal(sanitizeFilename("../../my file (1).pdf"), "my_file__1_.pdf");
  });

  it("validate middleware passes coerced params and rejects invalid params", () => {
    const middleware = validate({ params: idParamSchema });

    const goodReq = { params: { id: "42" } };
    let goodNextErr;
    middleware(goodReq, {}, (err) => {
      goodNextErr = err;
    });
    assert.equal(goodNextErr, undefined);
    assert.equal(goodReq.validated.params.id, 42);

    const badReq = { params: { id: "abc" } };
    let badNextErr;
    middleware(badReq, {}, (err) => {
      badNextErr = err;
    });
    assert.equal(badNextErr.statusCode, 400);
    assert.equal(badNextErr.message, "Validation failed");
    assert.ok(badNextErr.errors.length > 0);
  });
});

describe("Phase 4 Express API Integration", () => {
  let server;
  let baseUrl;

  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it("GET /api/v1/meta/capabilities returns 200 and rate limit headers", async () => {
    const res = await fetch(`${baseUrl}/api/v1/meta/capabilities`);
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.security.validation, "zod");
    assert.ok(res.headers.get("ratelimit-limit"));
  });

  it("GET /api/v1/meta/roles?limit=999 fails Zod validation with 400", async () => {
    const res = await fetch(`${baseUrl}/api/v1/meta/roles?limit=999`);
    const body = await res.json();

    assert.equal(res.status, 400);
    assert.equal(body.success, false);
    assert.equal(body.message, "Validation failed");
    assert.ok(body.errors.some((e) => e.field === "limit"));
  });

  it("GET /api/v1/meta/permissions?sortOrder=BAD fails Zod validation with 400", async () => {
    const res = await fetch(`${baseUrl}/api/v1/meta/permissions?sortOrder=BAD`);
    const body = await res.json();

    assert.equal(res.status, 400);
    assert.equal(body.success, false);
    assert.ok(body.errors.some((e) => e.field === "sortOrder"));
  });

  it("Undefined route returns structured 404 JSON", async () => {
    const res = await fetch(`${baseUrl}/api/v1/nonexistent-route`);
    const body = await res.json();

    assert.equal(res.status, 404);
    assert.equal(body.success, false);
    assert.match(body.message, /Route not found/);
  });

  it("Malformed JSON body returns 400 cleanly", async () => {
    const res = await fetch(`${baseUrl}/api/v1/meta/capabilities`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad-json",
    });
    const body = await res.json();

    assert.equal(res.status, 400);
    assert.equal(body.success, false);
    assert.equal(body.message, "Malformed JSON in request body");
  });
});
