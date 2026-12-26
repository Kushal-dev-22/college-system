import {
  ConflictException,
  Injectable,
  NotFoundException,
  BadRequestException,
  UnprocessableEntityException
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { RowDataPacket, ResultSetHeader, PoolConnection } from 'mysql2/promise';
import { calculateResult, validateRecord } from '../academic.js';
import { DatabaseService } from '../database/database.service.js';
import { CreateCourseDto, CreatePlacementDto, CreateStudentDto, RecordDto } from './management.dto.js';

interface StudentRow extends RowDataPacket {
  id: string;
  rollNumber: string;
  name: string;
  username: string;
  program: string;
  branch: string;
  currentSemester: number;
}

interface CourseRow extends RowDataPacket {
  enrollmentId: string;
  studentId: string;
  semester: number;
  subjectId: string;
  subject: string;
  code: string;
  internalMarks: number | null;
  externalMarks: number | null;
  attendancePresent: number;
  attendanceTotal: number;
}

interface PlacementRow extends RowDataPacket {
  id: string;
  title: string;
  company: string;
  location: string;
  type: string;
  description: string;
  deadline: string | null;
}

@Injectable()
export class ManagementService {
  constructor(private readonly database: DatabaseService) {}

  private async transaction<T>(operation: (connection: PoolConnection) => Promise<T>) {
    const connection = await this.database.pool.getConnection();
    try {
      await connection.beginTransaction();
      const result = await operation(connection);
      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async dashboard() {
    const [[counts]] = await this.database.pool.query<RowDataPacket[]>(
      `SELECT (SELECT COUNT(*) FROM students) AS students,
              (SELECT COUNT(*) FROM programs) AS programs,
              (SELECT COUNT(*) FROM branches) AS branches,
              (SELECT COUNT(*) FROM placements WHERE is_active=TRUE) AS placements`
    );
    const [outcomes] = await this.database.pool.query<RowDataPacket[]>(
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
    return { counts, outcomes };
  }

  async listStudents() {
    const [students] = await this.database.pool.query<StudentRow[]>(
      `SELECT s.id, s.roll_number AS rollNumber, u.display_name AS name, u.username,
              p.name AS program, b.name AS branch, sem.semester_number AS currentSemester
       FROM students s
       JOIN users u ON u.id=s.user_id
       JOIN programs p ON p.id=s.program_id
       JOIN branches b ON b.id=s.branch_id
       JOIN semesters sem ON sem.id=s.current_semester_id
       ORDER BY s.roll_number`
    );
    const [courses] = await this.database.pool.query<CourseRow[]>(
      `SELECT e.id AS enrollmentId, e.student_id AS studentId, sem.semester_number AS semester,
              su.id AS subjectId, su.name AS subject, su.code, e.internal_marks AS internalMarks,
              e.external_marks AS externalMarks, e.attendance_present AS attendancePresent,
              e.attendance_total AS attendanceTotal
       FROM enrollments e
       JOIN semester_subjects ss ON ss.id=e.semester_subject_id
       JOIN semesters sem ON sem.id=COALESCE(e.attempt_semester_id, ss.semester_id)
       JOIN subjects su ON su.id=ss.subject_id
       ORDER BY sem.semester_number, su.code`
    );
    const byStudent = new Map(students.map((student) => [student.id, { ...student, records: [] as Array<CourseRow & ReturnType<typeof calculateResult>> }]));
    for (const row of courses) {
      const student = byStudent.get(row.studentId);
      if (student) student.records.push({ ...row, ...calculateResult(row.internalMarks, row.externalMarks) });
    }
    return [...byStudent.values()].map((student) => {
      const clearedSubjects = new Set(student.records.filter((record) => record.status === 'PASS').map((record) => record.subjectId));
      return {
        ...student,
        records: student.records.map((record) => ({
          ...record,
          status: record.status === 'BACKLOG' && clearedSubjects.has(record.subjectId) ? 'CLEARED' : record.status
        }))
      };
    });
  }

  async catalog() {
    const [rows] = await this.database.pool.query<RowDataPacket[]>(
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
    return rows;
  }

  async addCourse(input: CreateCourseDto) {
    const branchId = input.branchId.trim();
    const semesterId = input.semesterId.trim();
    const code = input.code.trim().toUpperCase();
    const subject = input.subject.trim();
    if (!branchId || !semesterId || !code || !subject) {
      throw new BadRequestException('Choose a branch and semester, and provide a subject code, name, and 1–6 credits.');
    }
    return this.transaction(async (connection) => {
      const [[pair]] = await connection.execute<RowDataPacket[]>(
        `SELECT b.id AS branchId, sem.id AS semesterId
         FROM branches b JOIN semesters sem ON sem.program_id=b.program_id
         WHERE b.id=? AND sem.id=?`,
        [branchId, semesterId]
      );
      if (!pair) throw new BadRequestException('That semester does not belong to the selected program branch.');
      const [[existing]] = await connection.execute<RowDataPacket[]>(
        'SELECT id, name FROM subjects WHERE code=?',
        [code]
      );
      if (existing && String(existing.name).toLowerCase() !== subject.toLowerCase()) {
        throw new ConflictException('That subject code is already assigned to a different subject name.');
      }
      const subjectId = existing?.id || randomUUID();
      if (!existing) {
        await connection.execute(
          'INSERT INTO subjects (id, code, name, credits) VALUES (?, ?, ?, ?)',
          [subjectId, code, subject, input.credits]
        );
      }
      const [offerings] = await connection.execute<RowDataPacket[]>(
        'SELECT id FROM semester_subjects WHERE branch_id=? AND semester_id=? AND subject_id=?',
        [branchId, semesterId, subjectId]
      );
      if (offerings.length) throw new ConflictException('This subject is already part of the selected branch and semester.');
      const offeringId = randomUUID();
      await connection.execute(
        'INSERT INTO semester_subjects (id, branch_id, semester_id, subject_id) VALUES (?, ?, ?, ?)',
        [offeringId, branchId, semesterId, subjectId]
      );
      const [students] = await connection.execute<RowDataPacket[]>(
        'SELECT id FROM students WHERE branch_id=? AND current_semester_id=?',
        [branchId, semesterId]
      );
      for (const student of students) {
        await connection.execute(
          'INSERT INTO enrollments (id, student_id, semester_subject_id) VALUES (?, ?, ?)',
          [randomUUID(), student.id, offeringId]
        );
      }
      return { added: true, enrolledStudents: students.length };
    });
  }

  async createStudent(input: CreateStudentDto) {
    const name = input.name.trim();
    const username = input.username.trim().toLowerCase();
    const rollNumber = input.rollNumber.trim().toUpperCase();
    if (!name || !username || !rollNumber) {
      throw new BadRequestException('Student name, username, and roll number cannot be blank.');
    }
    const passwordHash = await bcrypt.hash(input.password, 10);
    try {
      return await this.transaction(async (connection) => {
        const [[academicPath]] = await connection.execute<RowDataPacket[]>(
          `SELECT b.id AS branchId, sem.id AS semesterId
           FROM branches b JOIN semesters sem ON sem.program_id=b.program_id
           WHERE b.id=? AND b.program_id=? AND sem.id=?`,
          [input.branchId, input.programId, input.semesterId]
        );
        if (!academicPath) throw new BadRequestException('Choose a branch and semester from the selected program.');
        const userId = randomUUID();
        const studentId = randomUUID();
        await connection.execute(
          'INSERT INTO users (id, username, display_name, password_hash, role) VALUES (?, ?, ?, ?, ?)',
          [userId, username, name, passwordHash, 'STUDENT']
        );
        await connection.execute(
          `INSERT INTO students (id, user_id, roll_number, program_id, branch_id, current_semester_id, enrolled_on)
           VALUES (?, ?, ?, ?, ?, ?, CURRENT_DATE)`,
          [studentId, userId, rollNumber, input.programId, input.branchId, input.semesterId]
        );
        const [offerings] = await connection.execute<RowDataPacket[]>(
          'SELECT id FROM semester_subjects WHERE branch_id=? AND semester_id=?',
          [input.branchId, input.semesterId]
        );
        for (const offering of offerings) {
          await connection.execute(
            'INSERT INTO enrollments (id, student_id, semester_subject_id) VALUES (?, ?, ?)',
            [randomUUID(), studentId, offering.id]
          );
        }
        return { studentId, name, rollNumber, enrolledSubjects: offerings.length };
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'ER_DUP_ENTRY') {
        throw new ConflictException('That username or roll number is already in use.');
      }
      throw error;
    }
  }

  async placements() {
    const [rows] = await this.database.pool.query<PlacementRow[]>(
      `SELECT id, title, company, location, opportunity_type AS type, description, deadline
       FROM placements WHERE is_active=TRUE ORDER BY created_at DESC`
    );
    return rows;
  }

  async updateRecord(enrollmentId: string, input: RecordDto) {
    const error = validateRecord(input);
    if (error) throw new BadRequestException(error);
    const [result] = await this.database.pool.execute<ResultSetHeader>(
      `UPDATE enrollments SET internal_marks=?, external_marks=?, attendance_present=?, attendance_total=?
       WHERE id=?`,
      [input.internalMarks, input.externalMarks, input.attendancePresent, input.attendanceTotal, enrollmentId]
    );
    if (!result.affectedRows) throw new NotFoundException('Student record was not found.');
    return { saved: true };
  }

  async promoteStudent(studentId: string) {
    return this.transaction(async (connection) => {
      const [[student]] = await connection.execute<RowDataPacket[]>(
        `SELECT s.id, s.branch_id AS branchId, s.program_id AS programId,
                sem.id AS semesterId, sem.semester_number AS semesterNumber, p.duration_years AS durationYears
         FROM students s JOIN semesters sem ON sem.id=s.current_semester_id JOIN programs p ON p.id=s.program_id
         WHERE s.id=? FOR UPDATE`,
        [studentId]
      );
      if (!student) throw new NotFoundException('Student was not found.');
      if (Number(student.semesterNumber) >= Number(student.durationYears) * 2) {
        throw new BadRequestException('This student is already in the final semester.');
      }
      const [[summary]] = await connection.execute<RowDataPacket[]>(
        `SELECT COUNT(*) AS enrolled,
                SUM(internal_marks IS NOT NULL AND external_marks IS NOT NULL) AS finalized,
                SUM(attempt_number=1) AS standardCourses
         FROM enrollments e JOIN semester_subjects ss ON ss.id=e.semester_subject_id
         WHERE e.student_id=? AND COALESCE(e.attempt_semester_id, ss.semester_id)=?`,
        [student.id, student.semesterId]
      );
      const [[curriculum]] = await connection.execute<RowDataPacket[]>(
        'SELECT COUNT(*) AS offered FROM semester_subjects WHERE branch_id=? AND semester_id=?',
        [student.branchId, student.semesterId]
      );
      if (!Number(summary.enrolled)
        || Number(summary.standardCourses) !== Number(curriculum.offered)
        || Number(summary.finalized) !== Number(summary.enrolled)) {
        throw new UnprocessableEntityException('Finalize marks for every current-semester subject before promoting this student.');
      }
      const nextSemester = Number(student.semesterNumber) + 1;
      const nextSemesterId = `${student.programId}-semester-${nextSemester}`;
      await connection.execute('UPDATE students SET current_semester_id=? WHERE id=?', [nextSemesterId, student.id]);
      const [offerings] = await connection.execute<RowDataPacket[]>(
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
      return { promoted: true, semester: nextSemester, backlogsRetained: true };
    });
  }

  async addBacklogRetake(studentId: string, enrollmentId: string) {
    const [[backlog]] = await this.database.pool.execute<RowDataPacket[]>(
      `SELECT e.id, e.student_id AS studentId, ss.subject_id AS subjectId,
              s.current_semester_id AS semesterId, su.name AS subject
       FROM enrollments e
       JOIN semester_subjects ss ON ss.id=e.semester_subject_id
       JOIN students s ON s.id=e.student_id
       JOIN subjects su ON su.id=ss.subject_id
       WHERE e.id=? AND e.student_id=?`,
      [enrollmentId, studentId]
    );
    if (!backlog) throw new NotFoundException('Student record was not found.');
    const [[result]] = await this.database.pool.execute<RowDataPacket[]>(
      'SELECT internal_marks AS internalMarks, external_marks AS externalMarks FROM enrollments WHERE id=?',
      [backlog.id]
    );
    if (calculateResult(result.internalMarks, result.externalMarks).status !== 'BACKLOG') {
      throw new ConflictException('Only a failed subject can be added as a retake.');
    }
    const [[attempt]] = await this.database.pool.execute<RowDataPacket[]>(
      `SELECT COALESCE(MAX(attempt_number), 0) AS latest
       FROM enrollments
       WHERE student_id=? AND semester_subject_id=(SELECT semester_subject_id FROM enrollments WHERE id=?)`,
      [backlog.studentId, backlog.id]
    );
    const enrollmentIdNew = randomUUID();
    await this.database.pool.execute(
      `INSERT INTO enrollments (id, student_id, semester_subject_id, attempt_number, attempt_semester_id)
       VALUES (?, ?, (SELECT semester_subject_id FROM enrollments WHERE id=?), ?, ?)`,
      [enrollmentIdNew, backlog.studentId, backlog.id, Number(attempt.latest) + 1, backlog.semesterId]
    );
    return { enrollmentId: enrollmentIdNew, subject: backlog.subject };
  }

  async createPlacement(input: CreatePlacementDto) {
    if (![input.title, input.company, input.location, input.type, input.description].every((value) => value.trim())) {
      throw new BadRequestException('Title, company, location, type, and description are required.');
    }
    if (input.deadline && Number.isNaN(Date.parse(`${input.deadline}T00:00:00Z`))) {
      throw new BadRequestException('Deadline must be a valid calendar date in YYYY-MM-DD format.');
    }
    await this.database.pool.execute(
      `INSERT INTO placements (id, title, company, location, opportunity_type, description, deadline)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [randomUUID(), input.title.trim(), input.company.trim(), input.location.trim(),
        input.type.trim(), input.description.trim(), input.deadline || null]
    );
    return this.placements();
  }
}
