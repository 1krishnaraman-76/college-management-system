import { query, withTransaction } from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { recordAuditLog } from "./audit.service.js";

function computeGrade(marksObtained, maxMarks) {
  const pct = (Number(marksObtained) / Math.max(1, Number(maxMarks))) * 100;
  if (pct >= 90) return "O";
  if (pct >= 80) return "A+";
  if (pct >= 70) return "A";
  if (pct >= 60) return "B+";
  if (pct >= 50) return "B";
  if (pct >= 40) return "C";
  return "F";
}

export async function listExaminations({ courseId, semesterId } = {}) {
  const conditions = [];
  const params = [];
  if (courseId) {
    conditions.push("e.course_id = ?");
    params.push(Number(courseId));
  }
  if (semesterId) {
    conditions.push("e.semester_id = ?");
    params.push(Number(semesterId));
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  return query(
    `SELECT
       e.id,
       e.academic_year_id AS academicYearId,
       ay.name AS academicYearName,
       e.course_id AS courseId,
       c.code AS courseCode,
       c.name AS courseName,
       e.semester_id AS semesterId,
       sem.name AS semesterName,
       e.subject_id AS subjectId,
       sub.code AS subjectCode,
       sub.name AS subjectName,
       e.name,
       e.exam_type AS examType,
       DATE_FORMAT(e.exam_date, '%Y-%m-%d') AS examDate,
       TIME_FORMAT(e.start_time, '%H:%i') AS startTime,
       TIME_FORMAT(e.end_time, '%H:%i') AS endTime,
       e.max_marks AS maxMarks,
       e.passing_marks AS passingMarks,
       e.room_number AS roomNumber,
       (SELECT COUNT(*) FROM marks m WHERE m.examination_id = e.id) AS marksEnteredCount
     FROM examinations e
     INNER JOIN academic_years ay ON ay.id = e.academic_year_id
     INNER JOIN courses c ON c.id = e.course_id
     INNER JOIN semesters sem ON sem.id = e.semester_id
     INNER JOIN subjects sub ON sub.id = e.subject_id
     ${whereClause}
     ORDER BY e.exam_date DESC, e.start_time ASC`,
    params
  );
}

export async function createExamination(payload, actorUserId, ctx) {
  const result = await query(
    `INSERT INTO examinations (
       academic_year_id, course_id, semester_id, subject_id,
       name, exam_type, exam_date, start_time, end_time,
       max_marks, passing_marks, room_number
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      payload.academicYearId,
      payload.courseId,
      payload.semesterId,
      payload.subjectId,
      payload.name,
      payload.examType,
      payload.examDate,
      payload.startTime,
      payload.endTime,
      payload.maxMarks,
      payload.passingMarks,
      payload.roomNumber || null,
    ]
  );

  await recordAuditLog({
    userId: actorUserId,
    action: "EXAMINATION_CREATED",
    entityType: "examination",
    entityId: result.insertId,
    ...ctx,
    details: { name: payload.name, examDate: payload.examDate },
  });

  const [created] = await listExaminations().then((rows) =>
    rows.filter((r) => Number(r.id) === Number(result.insertId))
  );
  return created;
}

export async function deleteExamination(id, actorUserId, ctx) {
  await query(`DELETE FROM examinations WHERE id = ?`, [id]);
  await recordAuditLog({
    userId: actorUserId,
    action: "EXAMINATION_DELETED",
    entityType: "examination",
    entityId: id,
    ...ctx,
  });
}

export async function getExamMarksSheet(examId) {
  const [exam] = await query(
    `SELECT e.*, sub.code AS subjectCode, sub.name AS subjectName, c.name AS courseName, sem.name AS semesterName
     FROM examinations e
     INNER JOIN subjects sub ON sub.id = e.subject_id
     INNER JOIN courses c ON c.id = e.course_id
     INNER JOIN semesters sem ON sem.id = e.semester_id
     WHERE e.id = ? LIMIT 1`,
    [examId]
  );
  if (!exam) {
    throw new AppError(404, "Examination not found.");
  }

  const rows = await query(
    `SELECT
       st.id AS studentId,
       st.roll_number AS rollNumber,
       CONCAT_WS(' ', u.first_name, u.last_name) AS studentName,
       m.id AS markId,
       m.marks_obtained AS marksObtained,
       m.grade,
       m.remarks
     FROM students st
     INNER JOIN users u ON u.id = st.user_id
     LEFT JOIN marks m ON m.student_id = st.id AND m.examination_id = ?
     WHERE st.course_id = ? AND st.current_semester_id = ? AND st.status = 'active'
     ORDER BY st.roll_number ASC`,
    [examId, exam.course_id, exam.semester_id]
  );

  return { exam, entries: rows };
}

export async function saveExamMarks({ examId, entries, actorUserId, ctx }) {
  const [exam] = await query(`SELECT * FROM examinations WHERE id = ? LIMIT 1`, [examId]);
  if (!exam) {
    throw new AppError(404, "Examination not found.");
  }

  await withTransaction(async (conn) => {
    for (const entry of entries) {
      if (Number(entry.marksObtained) > Number(exam.max_marks)) {
        throw new AppError(
          400,
          `Marks (${entry.marksObtained}) cannot exceed max marks (${exam.max_marks}).`
        );
      }

      const grade = computeGrade(entry.marksObtained, exam.max_marks);
      await conn.execute(
        `INSERT INTO marks (examination_id, student_id, marks_obtained, grade, remarks, entered_by_user_id)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           marks_obtained = VALUES(marks_obtained),
           grade = VALUES(grade),
           remarks = VALUES(remarks),
           entered_by_user_id = VALUES(entered_by_user_id)`,
        [
          examId,
          entry.studentId,
          entry.marksObtained,
          grade,
          entry.remarks || null,
          actorUserId,
        ]
      );
    }

    await recordAuditLog({
      userId: actorUserId,
      action: "MARKS_ENTERED",
      entityType: "examination",
      entityId: examId,
      ...ctx,
      details: { count: entries.length },
      connection: conn,
      throwOnError: true,
    });
  });

  return getExamMarksSheet(examId);
}
