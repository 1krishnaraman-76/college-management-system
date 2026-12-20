import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { pool, withTransaction } from "../config/db.js";

const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD || "Demo@1234";

const DEMO_USERS = [
  { email: "superadmin@campuscore.edu", firstName: "Aarav", lastName: "Mehta", roleSlug: "super_admin" },
  { email: "admin@campuscore.edu", firstName: "Priya", lastName: "Sharma", roleSlug: "college_admin" },
  { email: "principal@campuscore.edu", firstName: "Dr. Rajesh", lastName: "Kulkarni", roleSlug: "principal" },
  { email: "hod@campuscore.edu", firstName: "Dr. Sneha", lastName: "Nair", roleSlug: "hod" },
  { email: "faculty@campuscore.edu", firstName: "Vikram", lastName: "Desai", roleSlug: "faculty" },
  { email: "student@campuscore.edu", firstName: "Ananya", lastName: "Verma", roleSlug: "student" },
  { email: "accountant@campuscore.edu", firstName: "Rohan", lastName: "Joshi", roleSlug: "accountant" },
  { email: "librarian@campuscore.edu", firstName: "Kavita", lastName: "Iyer", roleSlug: "librarian" },
  { email: "parent@campuscore.edu", firstName: "Suresh", lastName: "Verma", roleSlug: "parent" },
  { email: "placement@campuscore.edu", firstName: "Neha", lastName: "Kapoor", roleSlug: "placement_officer" },
];

/**
 * Seeds 10 role demo users PLUS relational college data across all ERP modules
 * so every dashboard works immediately out of the box.
 */
async function seedDemoUsers() {
  if (env.NODE_ENV === "production") {
    console.error("[Demo Seed] Refusing to seed demo accounts in production mode.");
    process.exitCode = 1;
    return;
  }

  try {
    const passwordHash = await bcrypt.hash(
      DEMO_PASSWORD,
      env.SECURITY.BCRYPT_SALT_ROUNDS
    );

    await withTransaction(async (conn) => {
      const [roles] = await conn.execute(`SELECT id, slug FROM roles`);
      const roleMap = new Map(roles.map((r) => [r.slug, r.id]));
      const userIdByEmail = new Map();

      for (const account of DEMO_USERS) {
        const roleId = roleMap.get(account.roleSlug);
        if (!roleId) {
          throw new Error(`Role "${account.roleSlug}" not found. Run "npm.cmd run db:seed" first.`);
        }

        await conn.execute(
          `INSERT INTO users (email, password_hash, first_name, last_name, is_active)
           VALUES (?, ?, ?, ?, 1)
           ON DUPLICATE KEY UPDATE
             password_hash = VALUES(password_hash),
             first_name = VALUES(first_name),
             last_name = VALUES(last_name),
             is_active = 1`,
          [account.email, passwordHash, account.firstName, account.lastName]
        );

        const [userRows] = await conn.execute(
          `SELECT id FROM users WHERE email = ? LIMIT 1`,
          [account.email]
        );
        const uid = userRows[0].id;
        userIdByEmail.set(account.email, uid);

        await conn.execute(
          `INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)`,
          [uid, roleId]
        );
      }

      // 1. Academic Year
      await conn.execute(
        `INSERT IGNORE INTO academic_years (name, start_date, end_date, is_current)
         VALUES ('2026-2027', '2026-07-01', '2027-06-30', 1)`
      );
      const [[yearRow]] = await conn.execute(
        `SELECT id FROM academic_years WHERE is_current = 1 LIMIT 1`
      );

      // 2. Departments
      const hodUid = userIdByEmail.get("hod@campuscore.edu");
      await conn.execute(
        `INSERT IGNORE INTO departments (code, name, description, hod_user_id)
         VALUES
           ('CSE', 'Computer Science & Engineering', 'Software engineering, AI & systems labs', ?),
           ('ECE', 'Electronics & Communication', 'VLSI, embedded systems & IoT', NULL)`,
        [hodUid]
      );
      const [[cseDept]] = await conn.execute(
        `SELECT id FROM departments WHERE code = 'CSE' LIMIT 1`
      );

      // 3. Course & Semesters
      await conn.execute(
        `INSERT IGNORE INTO courses (department_id, code, name, degree_level, duration_years, total_semesters)
         VALUES (?, 'BTECH-CSE', 'B.Tech in Computer Science', 'undergraduate', 4, 8)`,
        [cseDept.id]
      );
      const [[cseCourse]] = await conn.execute(
        `SELECT id FROM courses WHERE code = 'BTECH-CSE' LIMIT 1`
      );
      for (let num = 1; num <= 8; num += 1) {
        await conn.execute(
          `INSERT IGNORE INTO semesters (course_id, semester_number, name) VALUES (?, ?, ?)`,
          [cseCourse.id, num, `Semester ${num}`]
        );
      }
      const [[sem3]] = await conn.execute(
        `SELECT id FROM semesters WHERE course_id = ? AND semester_number = 3 LIMIT 1`,
        [cseCourse.id]
      );

      // 4. Subjects
      await conn.execute(
        `INSERT IGNORE INTO subjects (department_id, course_id, semester_id, code, name, credits, subject_type)
         VALUES
           (?, ?, ?, 'CS301', 'Data Structures & Algorithms', 4.0, 'theory'),
           (?, ?, ?, 'CS302', 'Database Management Systems', 4.0, 'theory'),
           (?, ?, ?, 'CS303', 'Operating Systems Lab', 2.0, 'practical')`,
        [
          cseDept.id, cseCourse.id, sem3.id,
          cseDept.id, cseCourse.id, sem3.id,
          cseDept.id, cseCourse.id, sem3.id,
        ]
      );
      const [[sub301]] = await conn.execute(`SELECT id FROM subjects WHERE code = 'CS301' LIMIT 1`);
      const [[sub302]] = await conn.execute(`SELECT id FROM subjects WHERE code = 'CS302' LIMIT 1`);
      const [[sub303]] = await conn.execute(`SELECT id FROM subjects WHERE code = 'CS303' LIMIT 1`);

      // 5. Faculty & HOD Profiles + Subject Assignments
      const facUid = userIdByEmail.get("faculty@campuscore.edu");
      await conn.execute(
        `INSERT IGNORE INTO faculty (user_id, department_id, employee_code, designation, qualification, joining_date, status)
         VALUES
           (?, ?, 'FAC-101', 'Associate Professor', 'Ph.D. Computer Science', '2022-08-01', 'active'),
           (?, ?, 'FAC-100', 'Professor & Head of Department', 'Ph.D. Distributed Systems', '2018-07-15', 'active')`,
        [facUid, cseDept.id, hodUid, cseDept.id]
      );
      const [[facRow]] = await conn.execute(`SELECT id FROM faculty WHERE user_id = ? LIMIT 1`, [facUid]);
      const [[hodFacRow]] = await conn.execute(`SELECT id FROM faculty WHERE user_id = ? LIMIT 1`, [hodUid]);

      await conn.execute(
        `INSERT IGNORE INTO faculty_subjects (faculty_id, subject_id, academic_year_id, section)
         VALUES (?, ?, ?, 'A'), (?, ?, ?, 'A'), (?, ?, ?, 'A')`,
        [
          facRow.id, sub301.id, yearRow.id,
          facRow.id, sub302.id, yearRow.id,
          hodFacRow.id, sub303.id, yearRow.id,
        ]
      );

      // 6. Parent & Student Profiles + Enrollment
      const parUid = userIdByEmail.get("parent@campuscore.edu");
      await conn.execute(
        `INSERT IGNORE INTO parents (user_id, occupation, relationship_note, address)
         VALUES (?, 'Civil Engineer', 'Father', '42 Lakeview Residency, Pune')`,
        [parUid]
      );
      const [[parentRow]] = await conn.execute(`SELECT id FROM parents WHERE user_id = ? LIMIT 1`, [parUid]);

      const stuUid = userIdByEmail.get("student@campuscore.edu");
      await conn.execute(
        `INSERT IGNORE INTO students (
           user_id, parent_id, department_id, course_id, current_semester_id,
           academic_year_id, roll_number, registration_number, admission_date, gender, status
         ) VALUES (?, ?, ?, ?, ?, ?, 'CSE2026-001', 'REG-2026-1001', '2025-08-01', 'female', 'active')`,
        [stuUid, parentRow.id, cseDept.id, cseCourse.id, sem3.id, yearRow.id]
      );
      const [[studentRow]] = await conn.execute(`SELECT id FROM students WHERE user_id = ? LIMIT 1`, [stuUid]);

      await conn.execute(
        `INSERT IGNORE INTO enrollments (student_id, course_id, semester_id, academic_year_id, enrolled_on, status)
         VALUES (?, ?, ?, ?, '2026-07-01', 'enrolled')`,
        [studentRow.id, cseCourse.id, sem3.id, yearRow.id]
      );

      // 7. Timetable & Attendance
      const [[ttCount]] = await conn.execute(`SELECT COUNT(*) AS c FROM timetable`);
      if (Number(ttCount.c) === 0) {
        await conn.execute(
          `INSERT INTO timetable (course_id, semester_id, subject_id, faculty_id, academic_year_id, day_of_week, start_time, end_time, room_number, section)
           VALUES
             (?, ?, ?, ?, ?, 'monday', '09:00:00', '10:00:00', 'A-201', 'A'),
             (?, ?, ?, ?, ?, 'wednesday', '11:00:00', '12:00:00', 'A-204', 'A')`,
          [cseCourse.id, sem3.id, sub301.id, facRow.id, yearRow.id, cseCourse.id, sem3.id, sub302.id, facRow.id, yearRow.id]
        );
      }

      const today = new Date().toISOString().slice(0, 10);
      await conn.execute(
        `INSERT IGNORE INTO attendance (student_id, subject_id, faculty_id, academic_year_id, attendance_date, status)
         VALUES (?, ?, ?, ?, ?, 'present'), (?, ?, ?, ?, ?, 'present')`,
        [studentRow.id, sub301.id, facRow.id, yearRow.id, today, studentRow.id, sub302.id, facRow.id, yearRow.id, today]
      );

      const admSeedUid = userIdByEmail.get("admin@campuscore.edu");
      await conn.execute(
        `INSERT IGNORE INTO faculty_attendance (faculty_id, department_id, attendance_date, status, marked_by_user_id)
         VALUES (?, ?, ?, 'present', ?), (?, ?, ?, 'present', ?)`,
        [facRow.id, cseDept.id, today, admSeedUid, hodFacRow.id, cseDept.id, today, admSeedUid]
      );

      // 8. Examination & Marks
      const [[exCount]] = await conn.execute(`SELECT COUNT(*) AS c FROM examinations`);
      if (Number(exCount.c) === 0) {
        const [exRes] = await conn.execute(
          `INSERT INTO examinations (academic_year_id, course_id, semester_id, subject_id, name, exam_type, exam_date, start_time, end_time, max_marks, passing_marks, room_number)
           VALUES (?, ?, ?, ?, 'Midterm Assessment', 'midterm', ?, '10:00:00', '12:00:00', 100, 40, 'Hall-B')`,
          [yearRow.id, cseCourse.id, sem3.id, sub301.id, today]
        );
        await conn.execute(
          `INSERT IGNORE INTO marks (examination_id, student_id, marks_obtained, grade, entered_by_user_id)
           VALUES (?, ?, 88, 'A+', ?)`,
          [exRes.insertId, studentRow.id, facUid]
        );
      }

      // 9. Fees & Payment Receipt
      const [[feeCount]] = await conn.execute(`SELECT COUNT(*) AS c FROM fees`);
      if (Number(feeCount.c) === 0) {
        const [feeRes] = await conn.execute(
          `INSERT INTO fees (student_id, academic_year_id, semester_id, fee_title, amount_due, due_date, status)
           VALUES (?, ?, ?, 'Semester 3 Tuition Fee', 45000.00, '2026-08-15', 'paid')`,
          [studentRow.id, yearRow.id, sem3.id]
        );
        const accUid = userIdByEmail.get("accountant@campuscore.edu");
        await conn.execute(
          `INSERT IGNORE INTO payments (fee_id, student_id, receipt_number, amount_paid, payment_method, transaction_reference, payment_status, recorded_by_user_id)
           VALUES (?, ?, 'RCP-DEMO-2026001', 45000.00, 'upi', 'UPI-DEMO-9081', 'completed', ?)`,
          [feeRes.insertId, studentRow.id, accUid]
        );
      }

      // 10. Library Books & Issue
      await conn.execute(
        `INSERT IGNORE INTO books (isbn, title, author, category, total_copies, available_copies, shelf_location)
         VALUES
           ('978-0262046305', 'Introduction to Algorithms', 'Thomas H. Cormen', 'Computer Science', 5, 4, 'CS-R1'),
           ('978-0134685991', 'Effective Java', 'Joshua Bloch', 'Programming', 4, 4, 'CS-R2')`
      );
      const [[book1]] = await conn.execute(`SELECT id FROM books WHERE isbn = '978-0262046305' LIMIT 1`);
      const [[issueCount]] = await conn.execute(`SELECT COUNT(*) AS c FROM book_issues`);
      if (Number(issueCount.c) === 0) {
        const libUid = userIdByEmail.get("librarian@campuscore.edu");
        const due14 = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
        await conn.execute(
          `INSERT INTO book_issues (book_id, user_id, issued_by_user_id, issued_at, due_date, status)
           VALUES (?, ?, ?, ?, ?, 'issued')`,
          [book1.id, stuUid, libUid, today, due14]
        );
      }

      // 11. Assignments, Study Materials, Notices, Events, Hostel, Transport, Placement, Notifications
      const [[asgCount]] = await conn.execute(`SELECT COUNT(*) AS c FROM assignments`);
      if (Number(asgCount.c) === 0) {
        const due7 = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10) + " 23:59:00";
        await conn.execute(
          `INSERT INTO assignments (subject_id, faculty_id, academic_year_id, title, description, due_date, max_score)
           VALUES (?, ?, ?, 'Binary Trees & AVL Rotations', 'Implement AVL insert and traversal in C++/Java.', ?, 100)`,
          [sub301.id, facRow.id, yearRow.id, due7]
        );
        await conn.execute(
          `INSERT INTO study_materials (subject_id, faculty_id, title, description, file_url, file_type)
           VALUES (?, ?, 'Unit 1: Asymptotic Analysis Slides', 'Lecture notes on Big-O, Omega, Theta.', 'https://campuscore.edu/docs/cs301-unit1.pdf', 'PDF')`,
          [sub301.id, facRow.id]
        );
      }

      const [[noticeCount]] = await conn.execute(`SELECT COUNT(*) AS c FROM notices`);
      if (Number(noticeCount.c) === 0) {
        const admUid = userIdByEmail.get("admin@campuscore.edu");
        await conn.execute(
          `INSERT INTO notices (title, content, department_id, is_pinned, published_by_user_id)
           VALUES ('Semester 3 Academic Calendar Published', 'Classes run Monday to Friday. Minimum 75% attendance is mandatory for end-semester exams.', NULL, 1, ?)`,
          [admUid]
        );
      }

      await conn.execute(
        `INSERT IGNORE INTO hostel_rooms (hostel_name, room_number, room_type, capacity, monthly_fee, status)
         VALUES ('Saraswati Girls Hostel', '204', 'double', 2, 4800.00, 'available')`
      );
      await conn.execute(
        `INSERT IGNORE INTO transport_routes (route_code, route_name, vehicle_number, driver_name, monthly_fee, status)
         VALUES ('RT-01', 'City Center — Campus Express', 'MH-12-ER-2026', 'Mahesh Patil', 1500.00, 'active')`
      );

      const [[driveCount]] = await conn.execute(`SELECT COUNT(*) AS c FROM placement_drives`);
      if (Number(driveCount.c) === 0) {
        const poUid = userIdByEmail.get("placement@campuscore.edu");
        const nextMonth = new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10);
        await conn.execute(
          `INSERT INTO placement_drives (company_name, job_role, package_lpa, eligibility_cgpa, drive_date, location, status, created_by_user_id)
           VALUES ('Vertex Cloud Systems', 'Associate Software Engineer', 9.5, 7.0, ?, 'Main Auditorium', 'upcoming', ?)`,
          [nextMonth, poUid]
        );
      }

      const [[notifCount]] = await conn.execute(`SELECT COUNT(*) AS c FROM notifications WHERE user_id = ?`, [stuUid]);
      if (Number(notifCount.c) === 0) {
        await conn.execute(
          `INSERT INTO notifications (user_id, title, message, type, reference_url)
           VALUES (?, 'Welcome to CampusCore ERP', 'Your Semester 3 timetable, attendance, and fee receipt are ready.', 'info', '/')`,
          [stuUid]
        );
      }
    });

    console.log("\n[Demo Seed] Success! 10 role demo accounts + full campus sample data are ready:");
    console.table(
      DEMO_USERS.map((u) => ({
        Role: u.roleSlug,
        Email: u.email,
        Password: DEMO_PASSWORD,
      }))
    );
  } catch (error) {
    console.error("[Demo Seed] Failed:", error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

seedDemoUsers();
