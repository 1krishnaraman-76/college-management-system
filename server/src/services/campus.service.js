import { query, withTransaction } from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { recordAuditLog } from "./audit.service.js";
import { getStudentPortalOverview } from "./students.service.js";

async function resolveFacultyIdForUser(userId) {
  const [fac] = await query(`SELECT id FROM faculty WHERE user_id = ? LIMIT 1`, [userId]);
  if (fac) return fac.id;
  const [fallback] = await query(`SELECT id FROM faculty LIMIT 1`);
  if (fallback) return fallback.id;
  throw new AppError(400, "No faculty profile exists to link this academic item.");
}

// ----------------------------------------------------------------------------
// ASSIGNMENTS, SUBMISSIONS & STUDY MATERIALS
// ----------------------------------------------------------------------------
export async function listAssignments(subjectId = null) {
  const where = subjectId ? "WHERE a.subject_id = ?" : "";
  const params = subjectId ? [Number(subjectId)] : [];

  return query(
    `SELECT
       a.id, a.subject_id AS subjectId, sub.code AS subjectCode, sub.name AS subjectName,
       a.faculty_id AS facultyId, CONCAT_WS(' ', u.first_name, u.last_name) AS facultyName,
       a.title, a.description, a.due_date AS dueDate, a.max_score AS maxScore,
       a.attachment_url AS attachmentUrl,
       (SELECT COUNT(*) FROM submissions s WHERE s.assignment_id = a.id) AS submissionsCount
     FROM assignments a
     INNER JOIN subjects sub ON sub.id = a.subject_id
     INNER JOIN faculty f ON f.id = a.faculty_id
     INNER JOIN users u ON u.id = f.user_id
     ${where}
     ORDER BY a.due_date DESC`,
    params
  );
}

export async function createAssignment(payload, userId, ctx) {
  const facultyId = await resolveFacultyIdForUser(userId);
  const res = await query(
    `INSERT INTO assignments (subject_id, faculty_id, academic_year_id, title, description, due_date, max_score, attachment_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      payload.subjectId,
      facultyId,
      payload.academicYearId,
      payload.title,
      payload.description || null,
      payload.dueDate,
      payload.maxScore,
      payload.attachmentUrl || null,
    ]
  );
  await recordAuditLog({
    userId,
    action: "ASSIGNMENT_CREATED",
    entityType: "assignment",
    entityId: res.insertId,
    ...ctx,
    details: { title: payload.title },
  });
  const rows = await listAssignments();
  return rows.find((r) => Number(r.id) === Number(res.insertId));
}

export async function listAssignmentSubmissions(assignmentId) {
  return query(
    `SELECT
       s.id, s.assignment_id AS assignmentId, s.student_id AS studentId,
       st.roll_number AS rollNumber,
       CONCAT_WS(' ', u.first_name, u.last_name) AS studentName,
       s.submission_text AS submissionText, s.submission_url AS submissionUrl,
       s.submitted_at AS submittedAt, s.score, s.feedback, s.graded_at AS gradedAt
     FROM submissions s
     INNER JOIN students st ON st.id = s.student_id
     INNER JOIN users u ON u.id = st.user_id
     WHERE s.assignment_id = ?
     ORDER BY s.submitted_at DESC`,
    [assignmentId]
  );
}

export async function submitAssignment({ assignmentId, userId, payload, ctx }) {
  const [student] = await query(`SELECT id FROM students WHERE user_id = ? LIMIT 1`, [userId]);
  if (!student) {
    throw new AppError(400, "Student profile not found for your account.");
  }

  await query(
    `INSERT INTO submissions (assignment_id, student_id, submission_text, submission_url)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       submission_text = VALUES(submission_text),
       submission_url = VALUES(submission_url),
       submitted_at = CURRENT_TIMESTAMP`,
    [assignmentId, student.id, payload.submissionText, payload.submissionUrl || null]
  );

  await recordAuditLog({
    userId,
    action: "ASSIGNMENT_SUBMITTED",
    entityType: "assignment",
    entityId: assignmentId,
    ...ctx,
  });
  return listAssignmentSubmissions(assignmentId);
}

export async function gradeSubmission({ submissionId, score, feedback, userId, ctx }) {
  await query(
    `UPDATE submissions SET score = ?, feedback = ?, graded_by_user_id = ?, graded_at = NOW() WHERE id = ?`,
    [score, feedback || null, userId, submissionId]
  );
  await recordAuditLog({
    userId,
    action: "SUBMISSION_GRADED",
    entityType: "submission",
    entityId: submissionId,
    ...ctx,
    details: { score },
  });
}

export async function listStudyMaterials(subjectId = null) {
  const where = subjectId ? "WHERE sm.subject_id = ?" : "";
  const params = subjectId ? [Number(subjectId)] : [];

  return query(
    `SELECT
       sm.id, sm.subject_id AS subjectId, sub.code AS subjectCode, sub.name AS subjectName,
       sm.title, sm.description, sm.file_url AS fileUrl, sm.file_type AS fileType,
       CONCAT_WS(' ', u.first_name, u.last_name) AS facultyName, sm.created_at AS createdAt
     FROM study_materials sm
     INNER JOIN subjects sub ON sub.id = sm.subject_id
     INNER JOIN faculty f ON f.id = sm.faculty_id
     INNER JOIN users u ON u.id = f.user_id
     ${where}
     ORDER BY sm.created_at DESC`,
    params
  );
}

export async function createStudyMaterial(payload, userId, ctx) {
  const facultyId = await resolveFacultyIdForUser(userId);
  const res = await query(
    `INSERT INTO study_materials (subject_id, faculty_id, title, description, file_url, file_type)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      payload.subjectId,
      facultyId,
      payload.title,
      payload.description || null,
      payload.fileUrl,
      payload.fileType,
    ]
  );
  await recordAuditLog({
    userId,
    action: "STUDY_MATERIAL_UPLOADED",
    entityType: "study_material",
    entityId: res.insertId,
    ...ctx,
  });
  const rows = await listStudyMaterials();
  return rows.find((r) => Number(r.id) === Number(res.insertId));
}

export async function deleteStudyMaterial(id) {
  await query(`DELETE FROM study_materials WHERE id = ?`, [id]);
}

// ----------------------------------------------------------------------------
// NOTICES, LEAVE REQUESTS & NOTIFICATIONS
// ----------------------------------------------------------------------------
export async function listNotices() {
  return query(
    `SELECT
       n.id, n.title, n.content, n.is_pinned AS isPinned,
       n.department_id AS departmentId, d.name AS departmentName,
       CONCAT_WS(' ', u.first_name, u.last_name) AS publisherName,
       n.published_at AS publishedAt
     FROM notices n
     LEFT JOIN departments d ON d.id = n.department_id
     LEFT JOIN users u ON u.id = n.published_by_user_id
     ORDER BY n.is_pinned DESC, n.published_at DESC`
  );
}

export async function createNotice(payload, userId, ctx) {
  const res = await query(
    `INSERT INTO notices (title, content, department_id, is_pinned, published_by_user_id)
     VALUES (?, ?, ?, ?, ?)`,
    [
      payload.title,
      payload.content,
      payload.departmentId || null,
      payload.isPinned ? 1 : 0,
      userId,
    ]
  );
  await recordAuditLog({
    userId,
    action: "NOTICE_PUBLISHED",
    entityType: "notice",
    entityId: res.insertId,
    ...ctx,
    details: { title: payload.title },
  });
  const rows = await listNotices();
  return rows.find((r) => Number(r.id) === Number(res.insertId));
}

export async function deleteNotice(id) {
  await query(`DELETE FROM notices WHERE id = ?`, [id]);
}

export async function listLeaveRequests({ userId = null, all = false } = {}) {
  const where = !all && userId ? "WHERE lr.user_id = ?" : "";
  const params = !all && userId ? [userId] : [];
  return query(
    `SELECT
       lr.id, lr.user_id AS userId,
       CONCAT_WS(' ', u.first_name, u.last_name) AS applicantName,
       u.email AS applicantEmail,
       lr.leave_type AS leaveType,
       DATE_FORMAT(lr.start_date, '%Y-%m-%d') AS startDate,
       DATE_FORMAT(lr.end_date, '%Y-%m-%d') AS endDate,
       lr.reason, lr.status, lr.review_notes AS reviewNotes,
       lr.created_at AS createdAt
     FROM leave_requests lr
     INNER JOIN users u ON u.id = lr.user_id
     ${where}
     ORDER BY lr.created_at DESC`,
    params
  );
}

export async function applyLeave(payload, userId, ctx) {
  const res = await query(
    `INSERT INTO leave_requests (user_id, leave_type, start_date, end_date, reason)
     VALUES (?, ?, ?, ?, ?)`,
    [userId, payload.leaveType, payload.startDate, payload.endDate, payload.reason]
  );
  await recordAuditLog({
    userId,
    action: "LEAVE_APPLIED",
    entityType: "leave_request",
    entityId: res.insertId,
    ...ctx,
  });
  return listLeaveRequests({ userId });
}

export async function reviewLeave(id, payload, reviewerUserId, ctx) {
  await query(
    `UPDATE leave_requests SET status = ?, reviewed_by_user_id = ?, reviewed_at = NOW(), review_notes = ? WHERE id = ?`,
    [payload.status, reviewerUserId, payload.reviewNotes || null, id]
  );
  await recordAuditLog({
    userId: reviewerUserId,
    action: `LEAVE_${payload.status.toUpperCase()}`,
    entityType: "leave_request",
    entityId: id,
    ...ctx,
  });
  return listLeaveRequests({ all: true });
}

export async function listUserNotifications(userId) {
  return query(
    `SELECT id, title, message, type, reference_url AS referenceUrl, is_read AS isRead, created_at AS createdAt
     FROM notifications
     WHERE user_id = ?
     ORDER BY created_at DESC
     LIMIT 20`,
    [userId]
  );
}

export async function markNotificationRead(id, userId) {
  await query(`UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`, [
    id,
    userId,
  ]);
}

export async function markAllNotificationsRead(userId) {
  await query(`UPDATE notifications SET is_read = 1 WHERE user_id = ?`, [userId]);
}

// ----------------------------------------------------------------------------
// PARENT PORTAL
// ----------------------------------------------------------------------------
export async function getParentPortalOverview(parentUserId) {
  const [parent] = await query(
    `SELECT p.id, p.occupation, p.relationship_note AS relationshipNote, p.address,
            CONCAT_WS(' ', u.first_name, u.last_name) AS fullName, u.email
     FROM parents p
     INNER JOIN users u ON u.id = p.user_id
     WHERE p.user_id = ? LIMIT 1`,
    [parentUserId]
  );
  if (!parent) return { parentProfileFound: false, wards: [] };

  const wards = await query(
    `SELECT id, user_id AS userId FROM students WHERE parent_id = ?`,
    [parent.id]
  );

  const wardOverviews = [];
  for (const w of wards) {
    const overview = await getStudentPortalOverview(w.userId);
    if (overview.profileFound) wardOverviews.push(overview);
  }

  return { parentProfileFound: true, parent, wards: wardOverviews };
}

// ----------------------------------------------------------------------------
// HOSTEL, TRANSPORT, PLACEMENTS, EVENTS, COMPLAINTS & AUDIT LOGS
// ----------------------------------------------------------------------------
export async function listHostelData() {
  const rooms = await query(
    `SELECT id, hostel_name AS hostelName, room_number AS roomNumber, room_type AS roomType,
            capacity, monthly_fee AS monthlyFee, status,
            (SELECT COUNT(*) FROM hostel_allocations ha WHERE ha.room_id = hostel_rooms.id AND ha.status = 'active') AS occupiedCount
     FROM hostel_rooms ORDER BY hostel_name ASC, room_number ASC`
  );
  const allocations = await query(
    `SELECT ha.id, ha.room_id AS roomId, hr.hostel_name AS hostelName, hr.room_number AS roomNumber,
            ha.student_id AS studentId, st.roll_number AS rollNumber,
            CONCAT_WS(' ', u.first_name, u.last_name) AS studentName,
            DATE_FORMAT(ha.allocated_on, '%Y-%m-%d') AS allocatedOn, ha.status
     FROM hostel_allocations ha
     INNER JOIN hostel_rooms hr ON hr.id = ha.room_id
     INNER JOIN students st ON st.id = ha.student_id
     INNER JOIN users u ON u.id = st.user_id
     ORDER BY ha.id DESC`
  );
  return { rooms, allocations };
}

export async function createHostelRoom(payload, userId, ctx) {
  const res = await query(
    `INSERT INTO hostel_rooms (hostel_name, room_number, room_type, capacity, monthly_fee)
     VALUES (?, ?, ?, ?, ?)`,
    [payload.hostelName, payload.roomNumber, payload.roomType, payload.capacity, payload.monthlyFee]
  );
  await recordAuditLog({ userId, action: "HOSTEL_ROOM_CREATED", entityType: "hostel_room", entityId: res.insertId, ...ctx });
  return listHostelData();
}

export async function allocateHostelRoom(payload, userId, ctx) {
  await withTransaction(async (conn) => {
    const [rooms] = await conn.execute(
      `SELECT id, capacity, (SELECT COUNT(*) FROM hostel_allocations WHERE room_id = ? AND status = 'active') AS occupied
       FROM hostel_rooms WHERE id = ? LIMIT 1 FOR UPDATE`,
      [payload.roomId, payload.roomId]
    );
    if (rooms.length === 0) throw new AppError(404, "Hostel room not found.");
    if (Number(rooms[0].occupied) >= Number(rooms[0].capacity)) {
      throw new AppError(400, "Selected hostel room is already at full capacity.");
    }
    const allocDate = payload.allocatedOn || new Date().toISOString().slice(0, 10);
    await conn.execute(
      `INSERT INTO hostel_allocations (room_id, student_id, allocated_on, status) VALUES (?, ?, ?, 'active')`,
      [payload.roomId, payload.studentId, allocDate]
    );
    if (Number(rooms[0].occupied) + 1 >= Number(rooms[0].capacity)) {
      await conn.execute(`UPDATE hostel_rooms SET status = 'full' WHERE id = ?`, [payload.roomId]);
    }
    await recordAuditLog({ userId, action: "HOSTEL_ALLOCATED", entityType: "hostel_allocation", entityId: payload.studentId, ...ctx, connection: conn, throwOnError: true });
  });
  return listHostelData();
}

export async function listTransportData() {
  const routes = await query(
    `SELECT id, route_code AS routeCode, route_name AS routeName, vehicle_number AS vehicleNumber,
            driver_name AS driverName, driver_phone AS driverPhone, stops_summary AS stopsSummary,
            monthly_fee AS monthlyFee, status
     FROM transport_routes ORDER BY route_code ASC`
  );
  const allocations = await query(
    `SELECT ta.id, ta.route_id AS routeId, tr.route_code AS routeCode, tr.route_name AS routeName,
            ta.student_id AS studentId, st.roll_number AS rollNumber,
            CONCAT_WS(' ', u.first_name, u.last_name) AS studentName,
            ta.pickup_stop AS pickupStop, DATE_FORMAT(ta.allocated_on, '%Y-%m-%d') AS allocatedOn, ta.status
     FROM transport_allocations ta
     INNER JOIN transport_routes tr ON tr.id = ta.route_id
     INNER JOIN students st ON st.id = ta.student_id
     INNER JOIN users u ON u.id = st.user_id
     ORDER BY ta.id DESC`
  );
  return { routes, allocations };
}

export async function createTransportRoute(payload, userId, ctx) {
  const res = await query(
    `INSERT INTO transport_routes (route_code, route_name, vehicle_number, driver_name, driver_phone, stops_summary, monthly_fee)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [payload.routeCode, payload.routeName, payload.vehicleNumber, payload.driverName, payload.driverPhone || null, payload.stopsSummary || null, payload.monthlyFee]
  );
  await recordAuditLog({ userId, action: "TRANSPORT_ROUTE_CREATED", entityType: "transport_route", entityId: res.insertId, ...ctx });
  return listTransportData();
}

export async function allocateTransport(payload, userId, ctx) {
  const allocDate = payload.allocatedOn || new Date().toISOString().slice(0, 10);
  await query(
    `INSERT INTO transport_allocations (route_id, student_id, pickup_stop, allocated_on, status)
     VALUES (?, ?, ?, ?, 'active')`,
    [payload.routeId, payload.studentId, payload.pickupStop, allocDate]
  );
  await recordAuditLog({ userId, action: "TRANSPORT_ALLOCATED", entityType: "transport_allocation", entityId: payload.studentId, ...ctx });
  return listTransportData();
}

export async function listPlacementData() {
  const drives = await query(
    `SELECT pd.id, pd.company_name AS companyName, pd.job_role AS jobRole, pd.package_lpa AS packageLpa,
            pd.eligibility_cgpa AS eligibilityCgpa, DATE_FORMAT(pd.drive_date, '%Y-%m-%d') AS driveDate,
            pd.location, pd.description, pd.status,
            (SELECT COUNT(*) FROM placement_applications pa WHERE pa.drive_id = pd.id) AS applicantsCount
     FROM placement_drives pd
     ORDER BY pd.drive_date DESC`
  );
  const applications = await query(
    `SELECT pa.id, pa.drive_id AS driveId, pd.company_name AS companyName, pd.job_role AS jobRole,
            pa.student_id AS studentId, st.roll_number AS rollNumber,
            CONCAT_WS(' ', u.first_name, u.last_name) AS studentName,
            pa.status, pa.remarks, pa.applied_at AS appliedAt
     FROM placement_applications pa
     INNER JOIN placement_drives pd ON pd.id = pa.drive_id
     INNER JOIN students st ON st.id = pa.student_id
     INNER JOIN users u ON u.id = st.user_id
     ORDER BY pa.applied_at DESC`
  );
  return { drives, applications };
}

export async function createPlacementDrive(payload, userId, ctx) {
  const res = await query(
    `INSERT INTO placement_drives (company_name, job_role, package_lpa, eligibility_cgpa, drive_date, location, description, created_by_user_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [payload.companyName, payload.jobRole, payload.packageLpa ?? null, payload.eligibilityCgpa, payload.driveDate, payload.location || null, payload.description || null, userId]
  );
  await recordAuditLog({ userId, action: "PLACEMENT_DRIVE_CREATED", entityType: "placement_drive", entityId: res.insertId, ...ctx });
  return listPlacementData();
}

export async function applyForPlacementDrive(driveId, userId, ctx) {
  const [student] = await query(`SELECT id FROM students WHERE user_id = ? LIMIT 1`, [userId]);
  if (!student) throw new AppError(400, "Only students with an active profile can apply.");
  await query(
    `INSERT INTO placement_applications (drive_id, student_id, status) VALUES (?, ?, 'applied')`,
    [driveId, student.id]
  );
  await recordAuditLog({ userId, action: "PLACEMENT_APPLIED", entityType: "placement_drive", entityId: driveId, ...ctx });
  return listPlacementData();
}

export async function updatePlacementApplication(appId, payload, userId, ctx) {
  await query(`UPDATE placement_applications SET status = ?, remarks = ? WHERE id = ?`, [
    payload.status,
    payload.remarks || null,
    appId,
  ]);
  await recordAuditLog({ userId, action: "PLACEMENT_STATUS_UPDATED", entityType: "placement_application", entityId: appId, ...ctx, details: payload });
  return listPlacementData();
}

export async function listEvents() {
  return query(
    `SELECT e.id, e.title, e.description, e.event_type AS eventType, e.venue,
            e.start_datetime AS startDatetime, e.end_datetime AS endDatetime,
            d.name AS organizerDepartmentName
     FROM events e
     LEFT JOIN departments d ON d.id = e.organizer_department_id
     ORDER BY e.start_datetime DESC`
  );
}

export async function createEvent(payload, userId, ctx) {
  const res = await query(
    `INSERT INTO events (title, description, event_type, venue, start_datetime, end_datetime, organizer_department_id, created_by_user_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [payload.title, payload.description || null, payload.eventType, payload.venue || null, payload.startDatetime, payload.endDatetime, payload.organizerDepartmentId || null, userId]
  );
  await recordAuditLog({ userId, action: "EVENT_CREATED", entityType: "event", entityId: res.insertId, ...ctx });
  return listEvents();
}

export async function deleteEvent(id) {
  await query(`DELETE FROM events WHERE id = ?`, [id]);
}

export async function listComplaints({ userId = null, all = false } = {}) {
  const where = !all && userId ? "WHERE c.submitted_by_user_id = ?" : "";
  const params = !all && userId ? [userId] : [];
  return query(
    `SELECT c.id, c.category, c.subject, c.description, c.priority, c.status,
            c.resolution_notes AS resolutionNotes, c.created_at AS createdAt,
            CONCAT_WS(' ', u.first_name, u.last_name) AS submitterName
     FROM complaints c
     INNER JOIN users u ON u.id = c.submitted_by_user_id
     ${where}
     ORDER BY c.created_at DESC`,
    params
  );
}

export async function createComplaint(payload, userId, ctx) {
  const res = await query(
    `INSERT INTO complaints (submitted_by_user_id, category, subject, description, priority)
     VALUES (?, ?, ?, ?, ?)`,
    [userId, payload.category, payload.subject, payload.description, payload.priority]
  );
  await recordAuditLog({ userId, action: "COMPLAINT_SUBMITTED", entityType: "complaint", entityId: res.insertId, ...ctx });
  return listComplaints({ userId });
}

export async function resolveComplaint(id, payload, userId, ctx) {
  await query(`UPDATE complaints SET status = ?, resolution_notes = ?, assigned_to_user_id = ? WHERE id = ?`, [
    payload.status,
    payload.resolutionNotes || null,
    userId,
    id,
  ]);
  await recordAuditLog({ userId, action: "COMPLAINT_UPDATED", entityType: "complaint", entityId: id, ...ctx, details: payload });
  return listComplaints({ all: true });
}
