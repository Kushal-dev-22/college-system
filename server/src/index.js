import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { createPool } from 'mysql2/promise';
import { calculateResult, validateRecord } from './academic.js';
import { getMysqlConfig } from './db-config.js';
import { describeServerError } from './errors.js';

const databaseConfig = getMysqlConfig();
if (!process.env.JWT_SECRET) throw new Error('Missing server setting: JWT_SECRET');
if (process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.startsWith('replace-')) {
  throw new Error('Set JWT_SECRET to a private random value of at least 32 characters.');
}

const pool = createPool({
  ...databaseConfig,
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true
});

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '32kb' }));

app.get('/api/health', async (_request, response, next) => {
  try {
    await pool.query('SELECT 1');
    response.json({ status: 'ok' });
  } catch (error) {
    next(error);
  }
});

app.post('/api/auth/login', async (request, response, next) => {
  try {
    const { username, password } = request.body || {};
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      return response.status(400).json({ error: 'Enter a username and password.' });
    }
    const [rows] = await pool.execute(
      'SELECT id, username, display_name, password_hash, role FROM users WHERE username = ? LIMIT 1',
      [username.trim().toLowerCase()]
    );
    const user = rows[0];
    if (!user) {
      const [[accounts]] = await pool.query('SELECT COUNT(*) AS total FROM users');
      if (Number(accounts.total) === 0) {
        return response.status(503).json({ error: 'No accounts exist yet. Run npm run db:seed to create the demo accounts.' });
      }
      return response.status(401).json({ error: 'The username or password is incorrect.' });
    }
    if (!(await bcrypt.compare(password, user.password_hash))) {
      return response.status(401).json({ error: 'The username or password is incorrect.' });
    }
    const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '8h' });
    response.json({ token, user: { id: user.id, username: user.username, name: user.display_name, role: user.role } });
  } catch (error) {
    next(error);
  }
});

function authenticate(role) {
  return (request, response, next) => {
    const token = request.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!token) return response.status(401).json({ error: 'Please sign in to continue.' });
    try {
      request.auth = jwt.verify(token, process.env.JWT_SECRET);
      if (role && request.auth.role !== role) return response.status(403).json({ error: 'You do not have access to this page.' });
      next();
    } catch {
      response.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    }
  };
}

async function listPlacements() {
  const [rows] = await pool.query(
    'SELECT id, title, company, location, opportunity_type AS type, description, deadline FROM placements WHERE is_active = TRUE ORDER BY created_at DESC'
  );
  return rows;
}

app.get('/api/student/dashboard', authenticate('STUDENT'), async (request, response, next) => {
  try {
    const [students] = await pool.execute(
      `SELECT s.id, s.roll_number AS rollNumber, s.enrolled_on AS enrolledOn, p.name AS program,
              p.duration_years AS durationYears, b.name AS branch, sem.id AS currentSemesterId,
              sem.semester_number AS currentSemester
       FROM students s
       JOIN programs p ON p.id=s.program_id
       JOIN branches b ON b.id=s.branch_id
       JOIN semesters sem ON sem.id=s.current_semester_id
       WHERE s.user_id=?`,
      [request.auth.sub]
    );
    const student = students[0];
    if (!student) return response.status(404).json({ error: 'No student profile is linked to this account.' });
    const [rows] = await pool.execute(
      `SELECT e.id AS enrollmentId, sem.semester_number AS semester, su.id AS subjectId,
              su.code, su.name AS subject, su.credits, e.internal_marks AS internalMarks,
              e.external_marks AS externalMarks, e.attendance_present AS attendancePresent,
              e.attendance_total AS attendanceTotal
       FROM enrollments e
       JOIN semester_subjects ss ON ss.id=e.semester_subject_id
       JOIN semesters sem ON sem.id=COALESCE(e.attempt_semester_id, ss.semester_id)
       JOIN subjects su ON su.id=ss.subject_id
       WHERE e.student_id=?
       ORDER BY sem.semester_number DESC, su.code`,
      [student.id]
    );
    const attempts = rows.map((row) => ({ ...row, ...calculateResult(row.internalMarks, row.externalMarks) }));
    const clearedSubjects = new Set(attempts.filter((row) => row.status === 'PASS').map((row) => row.subjectId));
    const records = attempts.map((row) => ({
      ...row,
      status: row.status === 'BACKLOG' && clearedSubjects.has(row.subjectId) ? 'CLEARED' : row.status
    }));
    const currentSubjects = records.filter((row) => row.semester === student.currentSemester);
    const [placements] = await pool.query(
      'SELECT id, title, company, location, opportunity_type AS type, description, deadline FROM placements WHERE is_active=TRUE ORDER BY created_at DESC'
    );
    response.json({
      student,
      currentSubjects,
      history: records.filter((row) => row.semester !== student.currentSemester),
      backlogCount: records.filter((row) => row.status === 'BACKLOG').length,
      attendance: currentSubjects.reduce((total, row) => {
        total.present += row.attendancePresent;
        total.classes += row.attendanceTotal;
        return total;
      }, { present: 0, classes: 0 }),
      placements
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/management/dashboard', authenticate('MANAGEMENT'), async (_request, response, next) => {
  try {
    const [[counts]] = await pool.query(
      `SELECT (SELECT COUNT(*) FROM students) AS students,
              (SELECT COUNT(*) FROM programs) AS programs,
              (SELECT COUNT(*) FROM branches) AS branches,
              (SELECT COUNT(*) FROM placements WHERE is_active=TRUE) AS placements`
    );
    const [outcomes] = await pool.query(
      `SELECT sem.semester_number AS semester, p.name AS program,
              SUM(CASE WHEN e.internal_marks IS NOT NULL AND e.external_marks IS NOT NULL
                       AND e.internal_marks + e.external_marks >= 40 THEN 1 ELSE 0 END) AS passed,
              SUM(CASE WHEN e.internal_marks IS NOT NULL AND e.external_marks IS NOT NULL
                       AND e.internal_marks + e.external_marks < 40 THEN 1 ELSE 0 END) AS backlogs
       FROM enrollments e
       JOIN semester_subjects ss ON ss.id=e.semester_subject_id
       JOIN semesters sem ON sem.id=COALESCE(e.attempt_semester_id, ss.semester_id)
       JOIN programs p ON p.id=sem.program_id
       GROUP BY p.id, sem.id
       ORDER BY p.name, sem.semester_number`
    );
    response.json({ counts, outcomes });
  } catch (error) {
    next(error);
  }
});

app.get('/api/management/students', authenticate('MANAGEMENT'), async (_request, response, next) => {
  try {
    const [students] = await pool.query(
      `SELECT s.id, s.roll_number AS rollNumber, u.display_name AS name, u.username,
              p.name AS program, b.name AS branch, sem.id AS currentSemesterId,
              sem.semester_number AS currentSemester
       FROM students s
       JOIN users u ON u.id=s.user_id
       JOIN programs p ON p.id=s.program_id
       JOIN branches b ON b.id=s.branch_id
       JOIN semesters sem ON sem.id=s.current_semester_id
       ORDER BY s.roll_number`
    );
    const [courses] = await pool.query(
      `SELECT e.id AS enrollmentId, e.student_id AS studentId, sem.semester_number AS semester,
              su.id AS subjectId, su.name AS subject, su.code, e.internal_marks AS internalMarks, e.external_marks AS externalMarks,
              e.attendance_present AS attendancePresent, e.attendance_total AS attendanceTotal
       FROM enrollments e
       JOIN semester_subjects ss ON ss.id=e.semester_subject_id
       JOIN semesters sem ON sem.id=COALESCE(e.attempt_semester_id, ss.semester_id)
       JOIN subjects su ON su.id=ss.subject_id
       ORDER BY sem.semester_number, su.code`
    );
    const byStudent = new Map(students.map((student) => [student.id, { ...student, records: [] }]));
    for (const row of courses) {
      const student = byStudent.get(row.studentId);
      if (student) student.records.push({ ...row, ...calculateResult(row.internalMarks, row.externalMarks) });
    }
    const results = [...byStudent.values()];
    for (const student of results) {
      const clearedSubjects = new Set(student.records.filter((record) => record.status === 'PASS').map((record) => record.subjectId));
      student.records = student.records.map((record) => ({
        ...record,
        status: record.status === 'BACKLOG' && clearedSubjects.has(record.subjectId) ? 'CLEARED' : record.status
      }));
    }
    response.json(results);
  } catch (error) {
    next(error);
  }
});

app.get('/api/management/catalog', authenticate('MANAGEMENT'), async (_request, response, next) => {
  try {
    const [programs] = await pool.query(
      `SELECT p.id, p.name, p.duration_years AS durationYears, b.id AS branchId, b.name AS branch,
              sem.id AS semesterId, sem.semester_number AS semester,
              su.id AS subjectId, su.code, su.name AS subject, su.credits
       FROM programs p
       JOIN branches b ON b.program_id=p.id
       JOIN semesters sem ON sem.program_id=p.id
       LEFT JOIN semester_subjects ss ON ss.branch_id=b.id AND ss.semester_id=sem.id
       LEFT JOIN subjects su ON su.id=ss.subject_id
       ORDER BY p.name, b.name, sem.semester_number, su.code`
    );
    response.json(programs);
  } catch (error) {
    next(error);
  }
});

app.post('/api/management/catalog', authenticate('MANAGEMENT'), async (request, response, next) => {
  const connection = await pool.getConnection();
  try {
    const { branchId, semesterId, code, subject, credits } = request.body || {};
    const normalizedCode = typeof code === 'string' ? code.trim().toUpperCase() : '';
    const normalizedSubject = typeof subject === 'string' ? subject.trim() : '';
    const creditValue = Number(credits);
    if (!branchId || !semesterId || !normalizedCode || !normalizedSubject || !Number.isInteger(creditValue) || creditValue < 1 || creditValue > 6) {
      return response.status(400).json({ error: 'Choose a branch and semester, and provide a subject code, name, and 1–6 credits.' });
    }
    await connection.beginTransaction();
    const [[pair]] = await connection.execute(
      `SELECT b.id AS branchId, sem.id AS semesterId
       FROM branches b JOIN semesters sem ON sem.program_id=b.program_id
       WHERE b.id=? AND sem.id=?`,
      [branchId, semesterId]
    );
    if (!pair) {
      await connection.rollback();
      return response.status(400).json({ error: 'That semester does not belong to the selected program branch.' });
    }
    const [[existing]] = await connection.execute('SELECT id, name FROM subjects WHERE code=?', [normalizedCode]);
    if (existing && existing.name.toLowerCase() !== normalizedSubject.toLowerCase()) {
      await connection.rollback();
      return response.status(409).json({ error: 'That subject code is already assigned to a different subject name.' });
    }
    const subjectId = existing?.id || randomUUID();
    if (!existing) {
      await connection.execute(
        'INSERT INTO subjects (id, code, name, credits) VALUES (?, ?, ?, ?)',
        [subjectId, normalizedCode, normalizedSubject, creditValue]
      );
    }
    const [offerings] = await connection.execute(
      'SELECT id FROM semester_subjects WHERE branch_id=? AND semester_id=? AND subject_id=?',
      [branchId, semesterId, subjectId]
    );
    if (offerings.length) {
      await connection.rollback();
      return response.status(409).json({ error: 'This subject is already part of the selected branch and semester.' });
    }
    const offeringId = randomUUID();
    await connection.execute(
      'INSERT INTO semester_subjects (id, branch_id, semester_id, subject_id) VALUES (?, ?, ?, ?)',
      [offeringId, branchId, semesterId, subjectId]
    );
    const [students] = await connection.execute(
      'SELECT id FROM students WHERE branch_id=? AND current_semester_id=?',
      [branchId, semesterId]
    );
    for (const student of students) {
      await connection.execute(
        'INSERT INTO enrollments (id, student_id, semester_subject_id) VALUES (?, ?, ?)',
        [randomUUID(), student.id, offeringId]
      );
    }
    await connection.commit();
    response.status(201).json({ added: true, enrolledStudents: students.length });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
});

app.post('/api/management/students', authenticate('MANAGEMENT'), async (request, response, next) => {
  const connection = await pool.getConnection();
  try {
    const { name, username, password, rollNumber, programId, branchId, semesterId } = request.body || {};
    const studentName = typeof name === 'string' ? name.trim() : '';
    const login = typeof username === 'string' ? username.trim().toLowerCase() : '';
    const roll = typeof rollNumber === 'string' ? rollNumber.trim().toUpperCase() : '';
    if (!studentName || !login || typeof password !== 'string' || password.length < 8 || !roll || !programId || !branchId || !semesterId) {
      return response.status(400).json({ error: 'Enter a name, username, password of at least 8 characters, roll number, program, branch, and semester.' });
    }
    await connection.beginTransaction();
    const [[academicPath]] = await connection.execute(
      `SELECT b.id AS branchId, sem.id AS semesterId
       FROM branches b JOIN semesters sem ON sem.program_id=b.program_id
       WHERE b.id=? AND b.program_id=? AND sem.id=?`,
      [branchId, programId, semesterId]
    );
    if (!academicPath) {
      await connection.rollback();
      return response.status(400).json({ error: 'Choose a branch and semester from the selected program.' });
    }
    const userId = randomUUID();
    const studentId = randomUUID();
    const passwordHash = await bcrypt.hash(password, 10);
    await connection.execute(
      'INSERT INTO users (id, username, display_name, password_hash, role) VALUES (?, ?, ?, ?, ?)',
      [userId, login, studentName, passwordHash, 'STUDENT']
    );
    await connection.execute(
      `INSERT INTO students (id, user_id, roll_number, program_id, branch_id, current_semester_id, enrolled_on)
       VALUES (?, ?, ?, ?, ?, ?, CURRENT_DATE)`,
      [studentId, userId, roll, programId, branchId, semesterId]
    );
    const [offerings] = await connection.execute(
      'SELECT id FROM semester_subjects WHERE branch_id=? AND semester_id=?',
      [branchId, semesterId]
    );
    for (const offering of offerings) {
      await connection.execute(
        'INSERT INTO enrollments (id, student_id, semester_subject_id) VALUES (?, ?, ?)',
        [randomUUID(), studentId, offering.id]
      );
    }
    await connection.commit();
    response.status(201).json({ studentId, name: studentName, rollNumber: roll, enrolledSubjects: offerings.length });
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') return response.status(409).json({ error: 'That username or roll number is already in use.' });
    next(error);
  } finally {
    connection.release();
  }
});

app.get('/api/management/placements', authenticate('MANAGEMENT'), async (_request, response, next) => {
  try {
    response.json(await listPlacements());
  } catch (error) {
    next(error);
  }
});

app.put('/api/management/records/:enrollmentId', authenticate('MANAGEMENT'), async (request, response, next) => {
  try {
    const fields = request.body || {};
    const invalid = validateRecord(fields);
    if (invalid) return response.status(400).json({ error: invalid });
    const [result] = await pool.execute(
      `UPDATE enrollments SET internal_marks=?, external_marks=?, attendance_present=?, attendance_total=?
       WHERE id=?`,
      [Number(fields.internalMarks), Number(fields.externalMarks), Number(fields.attendancePresent), Number(fields.attendanceTotal), request.params.enrollmentId]
    );
    if (!result.affectedRows) return response.status(404).json({ error: 'Student record was not found.' });
    response.json({ saved: true });
  } catch (error) {
    next(error);
  }
});

app.post('/api/management/students/:studentId/promote', authenticate('MANAGEMENT'), async (request, response, next) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[student]] = await connection.execute(
      `SELECT s.id, s.branch_id AS branchId, s.program_id AS programId,
              sem.id AS semesterId, sem.semester_number AS semesterNumber, p.duration_years AS durationYears
       FROM students s JOIN semesters sem ON sem.id=s.current_semester_id JOIN programs p ON p.id=s.program_id
       WHERE s.id=? FOR UPDATE`,
      [request.params.studentId]
    );
    if (!student) {
      await connection.rollback();
      return response.status(404).json({ error: 'Student was not found.' });
    }
    if (student.semesterNumber >= student.durationYears * 2) {
      await connection.rollback();
      return response.status(400).json({ error: 'This student is already in the final semester.' });
    }
    const [[summary]] = await connection.execute(
      `SELECT COUNT(*) AS enrolled,
              SUM(internal_marks IS NOT NULL AND external_marks IS NOT NULL) AS finalized,
              SUM(attempt_number=1) AS standardCourses
       FROM enrollments e JOIN semester_subjects ss ON ss.id=e.semester_subject_id
       WHERE e.student_id=? AND COALESCE(e.attempt_semester_id, ss.semester_id)=?`,
      [student.id, student.semesterId]
    );
    const [[curriculum]] = await connection.execute(
      'SELECT COUNT(*) AS offered FROM semester_subjects WHERE branch_id=? AND semester_id=?',
      [student.branchId, student.semesterId]
    );
    if (!summary.enrolled || Number(summary.standardCourses) !== Number(curriculum.offered) || Number(summary.finalized) !== Number(summary.enrolled)) {
      await connection.rollback();
      return response.status(409).json({ error: 'Finalize marks for every current-semester subject before promoting this student.' });
    }
    const nextSemester = student.semesterNumber + 1;
    const nextSemesterId = `${student.programId}-semester-${nextSemester}`;
    await connection.execute('UPDATE students SET current_semester_id=? WHERE id=?', [nextSemesterId, student.id]);
    const [offerings] = await connection.execute(
      'SELECT id FROM semester_subjects WHERE branch_id=? AND semester_id=?',
      [student.branchId, nextSemesterId]
    );
    for (const offering of offerings) {
      await connection.execute(
        `INSERT INTO enrollments (id, student_id, semester_subject_id)
         VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE id=id`,
        [randomUUID(), student.id, offering.id]
      );
    }
    await connection.commit();
    response.json({ promoted: true, semester: nextSemester, backlogsRetained: true });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
});

app.post('/api/management/students/:studentId/backlogs/:enrollmentId/retake', authenticate('MANAGEMENT'), async (request, response, next) => {
  try {
    const [[backlog]] = await pool.execute(
      `SELECT e.id, e.student_id AS studentId, ss.subject_id AS subjectId, s.branch_id AS branchId,
              s.current_semester_id AS semesterId, su.name AS subject
       FROM enrollments e
       JOIN semester_subjects ss ON ss.id=e.semester_subject_id
       JOIN students s ON s.id=e.student_id
       JOIN subjects su ON su.id=ss.subject_id
       WHERE e.id=? AND e.student_id=?`,
      [request.params.enrollmentId, request.params.studentId]
    );
    if (!backlog) return response.status(404).json({ error: 'Student record was not found.' });
    const [[result]] = await pool.execute('SELECT internal_marks AS internalMarks, external_marks AS externalMarks FROM enrollments WHERE id=?', [backlog.id]);
    if (calculateResult(result.internalMarks, result.externalMarks).status !== 'BACKLOG') {
      return response.status(409).json({ error: 'Only a failed subject can be added as a retake.' });
    }
    const [[attempt]] = await pool.execute(
      'SELECT COALESCE(MAX(attempt_number), 0) AS latest FROM enrollments WHERE student_id=? AND semester_subject_id=(SELECT semester_subject_id FROM enrollments WHERE id=?)',
      [backlog.studentId, backlog.id]
    );
    const [[student]] = await pool.execute(
      'SELECT current_semester_id AS semesterId FROM students WHERE id=?',
      [backlog.studentId]
    );
    const enrollmentId = randomUUID();
    await pool.execute(
      'INSERT INTO enrollments (id, student_id, semester_subject_id, attempt_number, attempt_semester_id) VALUES (?, ?, (SELECT semester_subject_id FROM enrollments WHERE id=?), ?, ?)',
      [enrollmentId, backlog.studentId, backlog.id, Number(attempt.latest) + 1, student.semesterId]
    );
    response.status(201).json({ enrollmentId, subject: backlog.subject });
  } catch (error) {
    next(error);
  }
});

app.post('/api/management/placements', authenticate('MANAGEMENT'), async (request, response, next) => {
  try {
    const { title, company, location, type, description, deadline } = request.body || {};
    if (![title, company, location, type, description].every((value) => typeof value === 'string' && value.trim())) {
      return response.status(400).json({ error: 'Title, company, location, type, and description are required.' });
    }
    if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
      return response.status(400).json({ error: 'Deadline must use YYYY-MM-DD.' });
    }
    await pool.execute(
      `INSERT INTO placements (id, title, company, location, opportunity_type, description, deadline)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [randomUUID(), title.trim(), company.trim(), location.trim(), type.trim(), description.trim(), deadline || null]
    );
    response.status(201).json(await listPlacements());
  } catch (error) {
    next(error);
  }
});

app.use((error, _request, response, _next) => {
  console.error(error);
  const failure = describeServerError(error);
  response.status(failure.status).json({ error: failure.message });
});

const port = Number(process.env.PORT || 4000);
const server = app.listen(port, () => console.log(`College System API listening on http://localhost:${port}`));

async function shutdown() {
  server.close();
  await pool.end();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
