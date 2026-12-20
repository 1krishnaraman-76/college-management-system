import {
  Activity,
  Award,
  BookMarked,
  BookOpen,
  Briefcase,
  Building2,
  CalendarCheck2,
  ClipboardCheck,
  CreditCard,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";

/**
 * All 10 RBAC roles, their portal paths, and demo email directory (no passwords).
 */
export const DEMO_ROLE_DIRECTORY = [
  {
    slug: "super_admin",
    label: "Super Admin",
    email: "superadmin@campuscore.edu",
    scope: "Full system control, RBAC & security audit",
    icon: ShieldCheck,
  },
  {
    slug: "college_admin",
    label: "College Admin",
    email: "admin@campuscore.edu",
    scope: "Users, departments, courses, exams & notices",
    icon: Building2,
  },
  {
    slug: "principal",
    label: "Principal",
    email: "principal@campuscore.edu",
    scope: "Institution-wide academic analytics & approvals",
    icon: Award,
  },
  {
    slug: "hod",
    label: "HOD",
    email: "hod@campuscore.edu",
    scope: "Department faculty, attendance & marks oversight",
    icon: Users,
  },
  {
    slug: "faculty",
    label: "Faculty",
    email: "faculty@campuscore.edu",
    scope: "Attendance, assignments, materials & internal marks",
    icon: BookOpen,
  },
  {
    slug: "student",
    label: "Student",
    email: "student@campuscore.edu",
    scope: "Attendance, timetable, results, fees & assignments",
    icon: GraduationCap,
  },
  {
    slug: "accountant",
    label: "Accountant",
    email: "accountant@campuscore.edu",
    scope: "Fee structures, payments, receipts & ledgers",
    icon: CreditCard,
  },
  {
    slug: "librarian",
    label: "Librarian",
    email: "librarian@campuscore.edu",
    scope: "Book catalog, issue/return & overdue fines",
    icon: BookOpen,
  },
  {
    slug: "parent",
    label: "Parent",
    email: "parent@campuscore.edu",
    scope: "Ward attendance, results, fees & notices",
    icon: Users,
  },
  {
    slug: "placement_officer",
    label: "Placement Officer",
    email: "placement@campuscore.edu",
    scope: "Campus recruitment drives & placement stats",
    icon: Briefcase,
  },
];

/**
 * Role-scoped sidebar navigation groups covering all 28 ERP modules.
 */
export const SIDEBAR_NAV_GROUPS = [
  {
    label: "Workspace",
    items: [
      {
        label: "My Dashboard",
        to: "/",
        icon: LayoutDashboard,
        description: "Role-specific dashboard & live metrics",
      },
      {
        label: "Campus & Notices",
        to: "/campus",
        icon: Megaphone,
        description: "Notices, Leaves, Placements, Hostels, Transport & Events",
      },
      {
        label: "LMS & Materials",
        to: "/learning",
        icon: FileText,
        description: "Assignments, submissions & study materials",
      },
      {
        label: "Library",
        to: "/library",
        icon: BookMarked,
        description: "Books catalog & issue/return records",
      },
    ],
  },
  {
    label: "Academics & Operations",
    items: [
      {
        label: "Students",
        to: "/students",
        icon: GraduationCap,
        description: "Admissions, student profiles & enrollments",
        allowedRoles: ["super_admin", "college_admin", "principal", "hod", "faculty", "accountant", "librarian", "placement_officer"],
      },
      {
        label: "Faculty & Subjects",
        to: "/faculty",
        icon: Users,
        description: "Faculty directory, subjects & allocations",
        allowedRoles: ["super_admin", "college_admin", "principal", "hod", "faculty"],
      },
      {
        label: "Attendance & Timetable",
        to: "/operations/attendance",
        icon: CalendarCheck2,
        description: "Daily attendance & weekly timetable",
        allowedRoles: ["super_admin", "college_admin", "principal", "hod", "faculty", "student"],
      },
      {
        label: "Exams & Results",
        to: "/operations/exams",
        icon: ClipboardCheck,
        description: "Exam schedule & marks entry",
        allowedRoles: ["super_admin", "college_admin", "principal", "hod", "faculty", "student"],
      },
      {
        label: "Fees & Payments",
        to: "/finance",
        icon: CreditCard,
        description: "Fee billing, collections & PDF receipts",
        allowedRoles: ["super_admin", "college_admin", "principal", "accountant"],
      },
      {
        label: "Reports & Audit",
        to: "/reports",
        icon: FileSpreadsheet,
        description: "PDF, Excel, CSV exports & security audit logs",
        allowedRoles: ["super_admin", "college_admin", "principal", "hod", "accountant", "librarian", "placement_officer"],
      },
    ],
  },
  {
    label: "Administration",
    items: [
      {
        label: "Departments",
        to: "/admin/departments",
        icon: Building2,
        description: "Manage academic departments & assign HODs",
        allowedRoles: ["super_admin", "college_admin"],
      },
      {
        label: "Courses & Semesters",
        to: "/admin/courses",
        icon: BookOpen,
        description: "Programs, semesters & academic years",
        allowedRoles: ["super_admin", "college_admin"],
      },
      {
        label: "Users & Roles",
        to: "/admin/users",
        icon: ShieldCheck,
        description: "Portal accounts, RBAC roles & active status",
        allowedRoles: ["super_admin", "college_admin"],
      },
      {
        label: "System Settings",
        to: "/admin/settings",
        icon: Settings,
        description: "Institution profile, attendance & grading settings",
        allowedRoles: ["super_admin", "college_admin", "principal"],
      },
      {
        label: "System Health",
        to: "/system-health",
        icon: Activity,
        description: "Express REST API & MySQL live diagnostics",
        allowedRoles: ["super_admin", "college_admin", "principal"],
      },
    ],
  },
];

export function getNavGroupsForRoles(userRoles = []) {
  return SIDEBAR_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) =>
        !item.allowedRoles ||
        item.allowedRoles.some((role) => userRoles.includes(role))
    ),
  })).filter((group) => group.items.length > 0);
}

export const ERP_ROLES = DEMO_ROLE_DIRECTORY.map((r) => r.label);

export const ERP_MODULES = [
  { id: 1, name: "Authentication & User Management", phase: "Phase 5", category: "Security" },
  { id: 2, name: "Admin Dashboard", phase: "Phase 6", category: "Administration" },
  { id: 3, name: "Student Management", phase: "Phase 7", category: "Academics" },
  { id: 4, name: "Faculty Management", phase: "Phase 8", category: "Academics" },
  { id: 5, name: "Department Management", phase: "Phase 6", category: "Structure" },
  { id: 6, name: "Course & Semester Management", phase: "Phase 6", category: "Structure" },
  { id: 7, name: "Subject Management", phase: "Phase 8", category: "Academics" },
  { id: 8, name: "Attendance Management", phase: "Phase 9", category: "Operations" },
  { id: 9, name: "Timetable Management", phase: "Phase 9", category: "Operations" },
  { id: 10, name: "Examination Management", phase: "Phase 10", category: "Assessments" },
  { id: 11, name: "Results & Marks Management", phase: "Phase 10", category: "Assessments" },
  { id: 12, name: "Fees Management", phase: "Phase 11", category: "Finance" },
  { id: 13, name: "Payment Management", phase: "Phase 11", category: "Finance" },
  { id: 14, name: "Library Management", phase: "Phase 11", category: "Campus" },
  { id: 15, name: "Assignment Management", phase: "Phase 12", category: "Learning" },
  { id: 16, name: "Study Material Management", phase: "Phase 12", category: "Learning" },
  { id: 17, name: "Notice Board", phase: "Phase 12", category: "Communication" },
  { id: 18, name: "Leave Management", phase: "Phase 12", category: "HR & Campus" },
  { id: 19, name: "Parent Portal", phase: "Phase 12", category: "Portals" },
  { id: 20, name: "Hostel Management", phase: "Phase 12", category: "Campus" },
  { id: 21, name: "Transport Management", phase: "Phase 12", category: "Campus" },
  { id: 22, name: "Placement Management", phase: "Phase 12", category: "Careers" },
  { id: 23, name: "Event Management", phase: "Phase 12", category: "Campus" },
  { id: 24, name: "Complaint & Feedback Management", phase: "Phase 12", category: "Support" },
  { id: 25, name: "Reports & Analytics", phase: "Phase 12", category: "Analytics" },
  { id: 26, name: "Notification Management", phase: "Phase 12", category: "Communication" },
  { id: 27, name: "System Settings", phase: "Phase 6", category: "Administration" },
  { id: 28, name: "Audit Logs", phase: "Phase 13", category: "Security" },
];
