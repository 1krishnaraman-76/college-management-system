import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import {
  createAcademicYearSchema,
  createCourseSchema,
  createDepartmentSchema,
  createSemesterSchema,
} from "../src/validators/academics.validator.js";
import {
  updateSettingsSchema,
  updateUserRoleSchema,
  updateUserStatusSchema,
} from "../src/validators/admin.validator.js";

describe("Phase 6 Academic & Admin Zod Validators", () => {
  it("validates academic year date ordering and format", () => {
    assert.equal(
      createAcademicYearSchema.safeParse({
        name: "2026-2027",
        startDate: "2026-07-01",
        endDate: "2027-06-30",
        isCurrent: true,
      }).success,
      true
    );
    assert.equal(
      createAcademicYearSchema.safeParse({
        name: "2026-2027",
        startDate: "2027-07-01",
        endDate: "2026-06-30",
      }).success,
      false
    );
  });

  it("validates department codes and normalizes uppercase", () => {
    const parsed = createDepartmentSchema.safeParse({
      code: "cse",
      name: "Computer Science & Engineering",
    });
    assert.equal(parsed.success, true);
    assert.equal(parsed.data.code, "CSE");

    assert.equal(
      createDepartmentSchema.safeParse({
        code: "bad code!",
        name: "X",
      }).success,
      false
    );
  });

  it("validates course and semester payloads", () => {
    const parsedCourse = createCourseSchema.safeParse({
      departmentId: "1",
      code: "btech-cse",
      name: "B.Tech Computer Science",
      degreeLevel: "undergraduate",
      durationYears: 4,
      totalSemesters: 8,
    });
    assert.equal(parsedCourse.success, true);
    assert.equal(parsedCourse.data.code, "BTECH-CSE");
    assert.equal(parsedCourse.data.autoGenerateSemesters, true);

    assert.equal(
      createSemesterSchema.safeParse({ semesterNumber: 0, name: "Sem 0" }).success,
      false
    );
  });

  it("validates admin settings, user status, and user role schemas", () => {
    assert.equal(
      updateSettingsSchema.safeParse({
        settings: [{ key: "attendance_min_percentage", value: "75" }],
      }).success,
      true
    );
    assert.equal(updateSettingsSchema.safeParse({ settings: [] }).success, false);
    assert.equal(updateUserStatusSchema.safeParse({ isActive: false }).success, true);
    assert.equal(updateUserRoleSchema.safeParse({ roleSlug: "hod" }).success, true);
    assert.equal(
      updateUserRoleSchema.safeParse({ roleSlug: "invalid_role" }).success,
      false
    );
  });
});

describe("Phase 6 Protected HTTP Endpoints", () => {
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

  const protectedEndpoints = [
    ["GET", "/api/v1/admin/overview"],
    ["GET", "/api/v1/admin/users"],
    ["GET", "/api/v1/admin/settings"],
    ["PUT", "/api/v1/admin/settings"],
    ["GET", "/api/v1/academics/years"],
    ["GET", "/api/v1/academics/departments"],
    ["POST", "/api/v1/academics/departments"],
    ["GET", "/api/v1/academics/courses"],
    ["POST", "/api/v1/academics/courses"],
  ];

  for (const [method, endpoint] of protectedEndpoints) {
    it(`${method} ${endpoint} rejects unauthenticated requests with 401`, async () => {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        method,
        headers: { "Content-Type": "application/json" },
        ...(method !== "GET" ? { body: JSON.stringify({}) } : {}),
      });
      assert.equal(res.status, 401);
    });
  }
});
