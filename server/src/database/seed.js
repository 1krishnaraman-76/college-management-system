import { pool, withTransaction } from "../config/db.js";

const CORE_ROLES = [
  { name: "Super Admin", slug: "super_admin", description: "Full system control and security configuration" },
  { name: "College Admin", slug: "college_admin", description: "Manage academic structure, users, and operations" },
  { name: "Principal", slug: "principal", description: "Institution-wide academic oversight and approvals" },
  { name: "HOD", slug: "hod", description: "Head of Department academic and faculty management" },
  { name: "Faculty", slug: "faculty", description: "Teaching, attendance, assignments, and internal marks" },
  { name: "Student", slug: "student", description: "Academics, attendance, exams, fees, and library access" },
  { name: "Accountant", slug: "accountant", description: "Fee structures, payment receipts, and financial reports" },
  { name: "Librarian", slug: "librarian", description: "Book catalog, issue/return tracking, and fines" },
  { name: "Parent", slug: "parent", description: "Monitor ward attendance, results, notices, and fees" },
  { name: "Placement Officer", slug: "placement_officer", description: "Manage campus placements and career events" },
];

const CORE_PERMISSIONS = [
  { code: "users.manage", module: "Authentication", description: "Create, update, and deactivate user accounts" },
  { code: "students.manage", module: "Students", description: "Create and update student records" },
  { code: "students.read", module: "Students", description: "View student profiles and enrollment details" },
  { code: "faculty.manage", module: "Faculty", description: "Create and manage faculty profiles" },
  { code: "departments.manage", module: "Departments", description: "Manage departments, courses, and semesters" },
  { code: "attendance.mark", module: "Attendance", description: "Mark daily class attendance" },
  { code: "attendance.edit", module: "Attendance", description: "Edit previously submitted attendance" },
  { code: "exams.manage", module: "Examinations", description: "Create and schedule examinations" },
  { code: "marks.enter", module: "Results", description: "Enter and update student marks" },
  { code: "fees.manage", module: "Fees", description: "Create fee records and waivers" },
  { code: "payments.record", module: "Payments", description: "Record fee payments and generate receipts" },
  { code: "library.manage", module: "Library", description: "Manage books, issues, and returns" },
  { code: "notices.publish", module: "Notices", description: "Publish announcements to roles or departments" },
  { code: "assignments.manage", module: "Learning", description: "Create assignments and upload study materials" },
  { code: "leaves.approve", module: "HR & Campus", description: "Approve or reject leave requests" },
  { code: "hostel.manage", module: "Campus", description: "Manage hostel rooms and allocations" },
  { code: "transport.manage", module: "Campus", description: "Manage transport routes and allocations" },
  { code: "placements.manage", module: "Careers", description: "Manage placement drives and student selections" },
  { code: "events.manage", module: "Campus", description: "Create and manage college events" },
  { code: "complaints.manage", module: "Support", description: "Review and resolve complaints & feedback" },
  { code: "reports.export", module: "Reports", description: "Export PDF, Excel, and CSV reports" },
  { code: "settings.manage", module: "Settings", description: "Configure system-wide settings" },
  { code: "audit.read", module: "Audit Logs", description: "Inspect security and activity audit logs" },
];

/**
 * Seeds the 10 RBAC roles and core permissions inside a MySQL transaction.
 */
async function runSeed() {
  try {
    const summary = await withTransaction(async (conn) => {
      for (const role of CORE_ROLES) {
        await conn.execute(
          `INSERT INTO roles (name, slug, description)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description)`,
          [role.name, role.slug, role.description]
        );
      }

      for (const perm of CORE_PERMISSIONS) {
        await conn.execute(
          `INSERT INTO permissions (code, module, description)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE module = VALUES(module), description = VALUES(description)`,
          [perm.code, perm.module, perm.description]
        );
      }

      // Grant baseline permissions per role
      const ROLE_PERMISSION_MAP = {
        super_admin: CORE_PERMISSIONS.map((p) => p.code),
        college_admin: CORE_PERMISSIONS.map((p) => p.code),
        principal: [
          "students.read",
          "notices.publish",
          "leaves.approve",
          "events.manage",
          "complaints.manage",
          "reports.export",
          "audit.read",
        ],
        hod: [
          "students.read",
          "attendance.mark",
          "attendance.edit",
          "marks.enter",
          "assignments.manage",
          "leaves.approve",
          "notices.publish",
          "reports.export",
        ],
        faculty: ["students.read", "attendance.mark", "marks.enter", "assignments.manage"],
        student: [],
        accountant: ["students.read", "fees.manage", "payments.record", "reports.export"],
        librarian: ["students.read", "library.manage", "reports.export"],
        parent: [],
        placement_officer: ["students.read", "placements.manage", "notices.publish", "events.manage", "reports.export"],
      };

      const [allRoles] = await conn.execute(`SELECT id, slug FROM roles`);
      const [allPermissions] = await conn.execute(`SELECT id, code FROM permissions`);
      const permByCode = new Map(allPermissions.map((p) => [p.code, p.id]));

      for (const role of allRoles) {
        const codes = ROLE_PERMISSION_MAP[role.slug] || [];
        for (const code of codes) {
          const permId = permByCode.get(code);
          if (permId) {
            await conn.execute(
              `INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)`,
              [role.id, permId]
            );
          }
        }
      }

      // Seed default academic year if none exists
      const [existingYears] = await conn.execute(
        `SELECT COUNT(*) AS total FROM academic_years`
      );
      if (Number(existingYears[0]?.total || 0) === 0) {
        await conn.execute(
          `INSERT INTO academic_years (name, start_date, end_date, is_current)
           VALUES ('2026-2027', '2026-07-01', '2027-06-30', 1)`
        );
      }

      // Seed baseline institution system settings
      const DEFAULT_SETTINGS = [
        {
          key: "institution_name",
          value: "CampusCore Institute of Technology",
          category: "general",
          description: "Official college name shown in reports, receipts, and headers",
        },
        {
          key: "institution_code",
          value: "CCIT-01",
          category: "general",
          description: "Institutional affiliation or registration code",
        },
        {
          key: "institution_email",
          value: "info@campuscore.edu",
          category: "general",
          description: "Primary official contact email",
        },
        {
          key: "institution_phone",
          value: "+91-98000-00000",
          category: "general",
          description: "Primary college administration phone number",
        },
        {
          key: "institution_address",
          value: "Knowledge Park, Sector 14, Academic Avenue",
          category: "general",
          description: "Campus postal address",
        },
        {
          key: "attendance_min_percentage",
          value: "75",
          category: "academic",
          description: "Minimum attendance percentage required for exam eligibility",
        },
        {
          key: "grading_scale",
          value: "10-Point CGPA",
          category: "academic",
          description: "Primary institution grading system",
        },
        {
          key: "maintenance_mode",
          value: "false",
          category: "security",
          description: "Temporarily restrict non-admin portal logins during maintenance",
        },
      ];

      for (const setting of DEFAULT_SETTINGS) {
        await conn.execute(
          `INSERT IGNORE INTO system_settings (setting_key, setting_value, category, description)
           VALUES (?, ?, ?, ?)`,
          [setting.key, setting.value, setting.category, setting.description]
        );
      }

      return {
        rolesSeeded: CORE_ROLES.length,
        permissionsSeeded: CORE_PERMISSIONS.length,
        settingsSeeded: DEFAULT_SETTINGS.length,
      };
    });

    console.log(
      `[DB Seed] Success! Seeded ${summary.rolesSeeded} roles and ${summary.permissionsSeeded} permissions.`
    );
  } catch (error) {
    console.error("[DB Seed] Failed:", error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

runSeed();
