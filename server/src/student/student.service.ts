import { Injectable, NotFoundException } from '@nestjs/common';
import { RowDataPacket } from 'mysql2';
import { calculateResult } from '../academic.js';
import { DatabaseService } from '../database/database.service.js';

interface StudentProfileRow extends RowDataPacket {
  id: string;
  rollNumber: string;
  enrolledOn: string;
  program: string;
  durationYears: number;
  branch: string;
  currentSemesterId: string;
  currentSemester: number;
}

interface StudentCourseRow extends RowDataPacket {
  enrollmentId: string;
  semester: number;
  subjectId: string;
  code: string;
  subject: string;
  credits: number;
  internalMarks: number | null;
  externalMarks: number | null;
  attendancePresent: number;
  attendanceTotal: number;
}

@Injectable()
export class StudentService {
  constructor(private readonly database: DatabaseService) {}

  async dashboard(userId: string) {
    const [students] = await this.database.pool.execute<StudentProfileRow[]>(
      `SELECT s.id, s.roll_number AS rollNumber, s.enrolled_on AS enrolledOn, p.name AS program,
              p.duration_years AS durationYears, b.name AS branch, sem.id AS currentSemesterId,
              sem.semester_number AS currentSemester
       FROM students s
       JOIN programs p ON p.id=s.program_id
       JOIN branches b ON b.id=s.branch_id
       JOIN semesters sem ON sem.id=s.current_semester_id
       WHERE s.user_id=?`,
      [userId]
    );
    const student = students[0];
    if (!student) throw new NotFoundException('No student profile is linked to this account.');

    const [rows] = await this.database.pool.execute<StudentCourseRow[]>(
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
    const [placements] = await this.database.pool.query<RowDataPacket[]>(
      `SELECT id, title, company, location, opportunity_type AS type, description, deadline
       FROM placements WHERE is_active=TRUE ORDER BY created_at DESC`
    );

    return {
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
    };
  }
}
