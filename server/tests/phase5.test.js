import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import app from "../src/app.js";
import { env } from "../src/config/env.js";
import { authorizePermissions, authorizeRoles } from "../src/middleware/auth.js";
import { signAuthToken, verifyAuthToken } from "../src/utils/jwt.js";
import {
  changePasswordSchema,
  createUserSchema,
  loginSchema,
} from "../src/validators/auth.validator.js";

describe("Phase 5 Auth Utilities, Zod Validators & RBAC Guards", () => {
  it("signs and verifies JWT payloads accurately", () => {
    const token = signAuthToken({ userId: 7, roles: ["college_admin"] });
    const decoded = verifyAuthToken(token);

    assert.equal(decoded.sub, "7");
    assert.deepEqual(decoded.roles, ["college_admin"]);
  });

  it("hashes and verifies passwords with bcryptjs", async () => {
    const hash = await bcrypt.hash("Campus@2026", 8);
    assert.notEqual(hash, "Campus@2026");
    assert.equal(await bcrypt.compare("Campus@2026", hash), true);
    assert.equal(await bcrypt.compare("WrongPass1", hash), false);
  });

  it("validates login, changePassword, and createUser Zod schemas", () => {
    assert.equal(
      loginSchema.safeParse({ email: "Admin@CampusCore.edu", password: "secret" }).success,
      true
    );
    assert.equal(
      loginSchema.safeParse({ email: "not-an-email", password: "" }).success,
      false
    );
    assert.equal(
      changePasswordSchema.safeParse({
        currentPassword: "OldPass1",
        newPassword: "OldPass1",
      }).success,
      false
    );
    assert.equal(
      createUserSchema.safeParse({
        email: "newstudent@campuscore.edu",
        password: "weak",
        firstName: "A",
        lastName: "B",
        roleSlug: "unknown_role",
      }).success,
      false
    );
  });

  it("authorizeRoles and authorizePermissions enforce 401 and 403 properly", () => {
    const roleGuard = authorizeRoles("super_admin", "college_admin");
    const permGuard = authorizePermissions("users.manage");

    // No user -> 401
    let err;
    roleGuard({}, {}, (e) => {
      err = e;
    });
    assert.equal(err.statusCode, 401);

    // Wrong role -> 403
    err = undefined;
    roleGuard({ user: { roles: ["student"] } }, {}, (e) => {
      err = e;
    });
    assert.equal(err.statusCode, 403);

    // Matching role -> passes
    err = undefined;
    roleGuard({ user: { roles: ["college_admin"] } }, {}, (e) => {
      err = e;
    });
    assert.equal(err, undefined);

    // Missing permission -> 403
    err = undefined;
    permGuard({ user: { permissions: ["students.read"] } }, {}, (e) => {
      err = e;
    });
    assert.equal(err.statusCode, 403);

    // Matching permission -> passes
    err = undefined;
    permGuard({ user: { permissions: ["users.manage", "students.read"] } }, {}, (e) => {
      err = e;
    });
    assert.equal(err, undefined);
  });
});

describe("Phase 5 Auth HTTP Endpoints", () => {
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

  it("GET /api/v1/auth/me returns 401 without cookie", async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/me`);
    const body = await res.json();
    assert.equal(res.status, 401);
    assert.equal(body.success, false);
  });

  it("GET /api/v1/auth/me returns 401 with forged JWT cookie", async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: {
        Cookie: `${env.JWT.COOKIE_NAME}=invalid.jwt.token`,
      },
    });
    assert.equal(res.status, 401);
  });

  it("POST /api/v1/auth/users returns 401 when unauthenticated", async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/users`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 401);
  });

  it("POST /api/v1/auth/login validates body with Zod before querying DB", async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "invalid-email", password: "" }),
    });
    const body = await res.json();
    assert.equal(res.status, 400);
    assert.equal(body.message, "Validation failed");
    assert.ok(body.errors.length >= 2);
  });

  it("POST /api/v1/auth/logout returns 200 and clears cookie", async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: "POST",
    });
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.match(res.headers.get("set-cookie") || "", new RegExp(env.JWT.COOKIE_NAME));
  });
});
