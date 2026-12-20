import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { buildCsvBuffer, getAvailableReportTypes } from "../src/services/reports.service.js";
import {
  createFacultySchema,
  createStudentSchema,
  createSubjectSchema,
} from "../src/validators/people.validator.js";
import {
  createBookSchema,
  createExamSchema,
  createFeeSchema,
  markAttendanceSchema,
  markFacultyAttendanceSchema,
} from "../src/validators/operations.validator.js";
import {
  createComplaintSchema,
  createLeaveSchema,
  createPlacementDriveSchema,
} from "../src/validators/campus.validator.js";

describe("Phases 7-13 Validators & Report Utilities", () => {
  it("validates student, faculty, and subject Zod schemas", () => {
    assert.equal(
      createSubjectSchema.safeParse({
        departmentId: 1,
        courseId: 1,
        semesterId: 1,
        code: "cs301",
        name: "Data Structures",
      }).success,
      true
    );

    assert.equal(
      createStudentSchema.safeParse({
        email: "bad-email",
        password: "123",
        firstName: "A",
        lastName: "B",
      }).success,
      false
    );

    assert.equal(
      createFacultySchema.safeParse({
        email: "fac@campuscore.edu",
        password: "Password1",
        firstName: "Vikram",
        lastName: "Desai",
        departmentId: 1,
        employeeCode: "fac-1",
        designation: "Professor",
        joiningDate: "2024-08-01",
      }).success,
      true
    );
  });

  it("validates attendance, exams, fees, library, leaves, placements, and complaints", () => {
    assert.equal(
      markAttendanceSchema.safeParse({
        subjectId: 1,
        academicYearId: 1,
        attendanceDate: "2026-12-19",
        records: [{ studentId: 1, status: "present" }],
      }).success,
      true
    );

    assert.equal(
      markFacultyAttendanceSchema.safeParse({
        attendanceDate: "2026-12-20",
        records: [{ facultyId: 1, status: "present" }],
      }).success,
      true
    );

    assert.equal(
      createExamSchema.safeParse({
        academicYearId: 1,
        courseId: 1,
        semesterId: 1,
        subjectId: 1,
        name: "Midterm",
        examDate: "2026-12-20",
        startTime: "10:00",
        endTime: "12:00",
      }).success,
      true
    );

    assert.equal(
      createFeeSchema.safeParse({
        studentId: 1,
        academicYearId: 1,
        semesterId: 1,
        feeTitle: "Tuition",
        amountDue: -50,
        dueDate: "2026-12-30",
      }).success,
      false
    );

    assert.equal(
      createBookSchema.safeParse({
        isbn: "978-0134685991",
        title: "Effective Java",
        author: "Joshua Bloch",
      }).success,
      true
    );

    assert.equal(
      createLeaveSchema.safeParse({
        leaveType: "casual",
        startDate: "2026-12-25",
        endDate: "2026-12-20",
        reason: "Travel",
      }).success,
      false
    );

    assert.equal(
      createPlacementDriveSchema.safeParse({
        companyName: "Vertex Cloud",
        jobRole: "SDE",
        driveDate: "2026-12-30",
      }).success,
      true
    );

    assert.equal(
      createComplaintSchema.safeParse({
        category: "Hostel",
        subject: "Wi-Fi speed",
        description: "Slow connection in room 204",
      }).success,
      true
    );
  });

  it("provides all 11 report types and generates escaped CSV buffers", () => {
    const types = getAvailableReportTypes();
    assert.equal(types.length, 11);

    const csv = buildCsvBuffer([
      { Name: 'Ananya "Ann" Verma', Roll: "CSE-01" },
    ]).toString("utf8");
    assert.match(csv, /"Ananya ""Ann"" Verma","CSE-01"/);
  });
});

describe("Phases 7-13 Protected Endpoint Guards", () => {
  let server;
  let baseUrl;

  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  const endpoints = [
    ["GET", "/api/v1/students"],
    ["GET", "/api/v1/students/me/overview"],
    ["GET", "/api/v1/faculty"],
    ["GET", "/api/v1/faculty/me/overview"],
    ["GET", "/api/v1/subjects"],
    ["GET", "/api/v1/operations/attendance"],
    ["GET", "/api/v1/operations/faculty-attendance"],
    ["GET", "/api/v1/operations/timetable"],
    ["GET", "/api/v1/exams"],
    ["GET", "/api/v1/finance/fees"],
    ["GET", "/api/v1/library/books"],
    ["GET", "/api/v1/campus/notices"],
    ["GET", "/api/v1/campus/placements"],
    ["GET", "/api/v1/campus/audit-logs"],
    ["GET", "/api/v1/reports/types"],
  ];

  for (const [method, endpoint] of endpoints) {
    it(`${method} ${endpoint} enforces 401 when unauthenticated`, async () => {
      const res = await fetch(`${baseUrl}${endpoint}`, { method });
      assert.equal(res.status, 401);
    });
  }
});
