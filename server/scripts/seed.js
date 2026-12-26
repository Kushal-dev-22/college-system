import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { createConnection } from 'mysql2/promise';
import { getMysqlConfig } from '../src/db-config.js';
import { createOfferingId } from '../src/seed-ids.js';
import 'dotenv/config';

const connection = await createConnection(getMysqlConfig());

const programs = [
  { id: 'program-btech', name: 'B.Tech', years: 4, branches: [{ id: 'branch-cse', name: 'Computer Science and Engineering' }, { id: 'branch-ece', name: 'Electronics and Communication Engineering' }] },
  { id: 'program-mtech', name: 'M.Tech', years: 2, branches: [{ id: 'branch-ai', name: 'Artificial Intelligence and Data Science' }] },
  { id: 'program-bba', name: 'BBA', years: 3, branches: [{ id: 'branch-business', name: 'Business Administration' }] }
];

const courseSets = {
  'B.Tech': [
    ['Engineering Mathematics I', 'Applied Physics', 'Programming Fundamentals', 'Engineering Graphics'],
    ['Engineering Mathematics II', 'Data Structures', 'Digital Logic Design', 'Communication Skills'],
    ['Discrete Mathematics', 'Object-Oriented Programming', 'Computer Organization', 'Database Systems'],
    ['Probability and Statistics', 'Operating Systems', 'Computer Networks', 'Design and Analysis of Algorithms'],
    ['Software Engineering', 'Theory of Computation', 'Web Application Development', 'Artificial Intelligence'],
    ['Compiler Design', 'Cloud Computing', 'Machine Learning', 'Information Security'],
    ['Distributed Systems', 'Data Mining', 'Mobile Application Development', 'Capstone Project I'],
    ['Internet of Things', 'Professional Elective', 'Capstone Project II', 'Engineering Ethics']
  ],
  'M.Tech': [
    ['Advanced Algorithms', 'Applied Machine Learning', 'Research Methods', 'Data Engineering'],
    ['Deep Learning', 'Distributed AI Systems', 'Responsible AI', 'Research Project I'],
    ['Natural Language Processing', 'Computer Vision', 'Optimization Methods', 'Research Project II'],
    ['Advanced Topics in AI', 'Industry Practicum', 'Thesis Seminar', 'Master Thesis']
  ],
  BBA: [
    ['Principles of Management', 'Business Communication', 'Financial Accounting', 'Microeconomics'],
    ['Marketing Management', 'Organizational Behaviour', 'Business Statistics', 'Macroeconomics'],
    ['Human Resource Management', 'Corporate Finance', 'Business Law', 'Operations Management'],
    ['Consumer Behaviour', 'Cost Accounting', 'Business Analytics', 'Entrepreneurship'],
    ['Strategic Management', 'Digital Marketing', 'International Business', 'Project Management'],
    ['Investment Analysis', 'Business Policy', 'Leadership and Governance', 'Industry Internship']
  ]
};

async function upsertUser({ id, username, name, password, role }) {
  const hash = await bcrypt.hash(password, 10);
  await connection.execute(
    `INSERT INTO users (id, username, display_name, password_hash, role)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE display_name=VALUES(display_name), password_hash=VALUES(password_hash), role=VALUES(role)`,
    [id, username, name, hash, role]
  );
}

try {
  const offeringIds = new Map();
  for (const program of programs) {
    await connection.execute(
      'INSERT INTO programs (id, name, duration_years) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE name=VALUES(name), duration_years=VALUES(duration_years)',
      [program.id, program.name, program.years]
    );
    const semesters = program.years * 2;
    for (let number = 1; number <= semesters; number += 1) {
      const semesterId = `${program.id}-semester-${number}`;
      await connection.execute(
        'INSERT INTO semesters (id, program_id, semester_number) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE semester_number=VALUES(semester_number)',
        [semesterId, program.id, number]
      );
      for (const branch of program.branches) {
        await connection.execute(
          'INSERT INTO branches (id, program_id, name) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE name=VALUES(name)',
          [branch.id, program.id, branch.name]
        );
        const courses = courseSets[program.name][number - 1];
        for (let index = 0; index < courses.length; index += 1) {
          const code = `${program.name.replace('.', '').toUpperCase()}-${String(number).padStart(2, '0')}-${String(index + 1).padStart(2, '0')}`;
          const subjectId = `subject-${program.id}-${number}-${index + 1}`;
          await connection.execute(
            'INSERT INTO subjects (id, code, name, credits) VALUES (?, ?, ?, 3) ON DUPLICATE KEY UPDATE name=VALUES(name)',
            [subjectId, code, courses[index]]
          );
          const offeringId = createOfferingId(program.id, branch.id, number, index + 1);
          await connection.execute(
            'INSERT INTO semester_subjects (id, branch_id, semester_id, subject_id) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE subject_id=VALUES(subject_id)',
            [offeringId, branch.id, semesterId, subjectId]
          );
          offeringIds.set(`${branch.id}:${number}:${index + 1}`, offeringId);
        }
      }
    }
  }

  await upsertUser({ id: 'user-management', username: 'admin', name: 'College Management', password: 'CollegeDemo!2026', role: 'MANAGEMENT' });
  await upsertUser({ id: 'user-ava', username: 'ava.shah@college.test', name: 'Ava Shah', password: 'StudentDemo!2026', role: 'STUDENT' });
  await upsertUser({ id: 'user-noah', username: 'noah.rao@college.test', name: 'Noah Rao', password: 'StudentDemo!2026', role: 'STUDENT' });

  const students = [
    { id: 'student-ava', user: 'user-ava', roll: 'CSE2025001', branch: 'branch-cse', semester: 2, name: 'Ava Shah' },
    { id: 'student-noah', user: 'user-noah', roll: 'ECE2025002', branch: 'branch-ece', semester: 1, name: 'Noah Rao' }
  ];
  for (const student of students) {
    await connection.execute(
      `INSERT INTO students (id, user_id, roll_number, program_id, branch_id, current_semester_id, enrolled_on)
       VALUES (?, ?, ?, 'program-btech', ?, ?, '2025-08-01')
       ON DUPLICATE KEY UPDATE roll_number=VALUES(roll_number), current_semester_id=VALUES(current_semester_id)`,
      [student.id, student.user, student.roll, student.branch, `program-btech-semester-${student.semester}`]
    );
    for (let semester = 1; semester <= student.semester; semester += 1) {
      for (let course = 1; course <= 4; course += 1) {
        const enrollmentId = `enrollment-${student.id}-${semester}-${course}`;
        const internal = student.id === 'student-ava' && semester === 1 && course === 4 ? 7 : student.id === 'student-ava' && semester === 2 && course === 4 ? null : 15;
        const external = internal === null ? null : student.id === 'student-ava' && semester === 1 && course === 4 ? 18 : student.id === 'student-noah' ? 58 : 55;
        await connection.execute(
          `INSERT INTO enrollments (id, student_id, semester_subject_id, internal_marks, external_marks, attendance_present, attendance_total)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE internal_marks=VALUES(internal_marks), external_marks=VALUES(external_marks),
             attendance_present=VALUES(attendance_present), attendance_total=VALUES(attendance_total)`,
          [enrollmentId, student.id, offeringIds.get(`${student.branch}:${semester}:${course}`), internal, external, semester === student.semester ? 24 - course : 38 - course, semester === student.semester ? 28 : 42]
        );
      }
    }
  }

  const placements = [
    ['placement-northstar', 'Graduate Software Engineer', 'Northstar Labs', 'Bengaluru, India', 'Full-time', 'Build reliable product features with a graduate engineering team. Open to final-year students across engineering branches.', '2027-02-15'],
    ['placement-greenfield', 'Data Analyst Intern', 'Greenfield Analytics', 'Remote / India', 'Internship', 'Work with the analytics team on dashboards, data quality, and business insights. Applications welcome from students with SQL fundamentals.', '2027-01-31']
  ];
  for (const placement of placements) {
    await connection.execute(
      `INSERT INTO placements (id, title, company, location, opportunity_type, description, deadline, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, TRUE)
       ON DUPLICATE KEY UPDATE title=VALUES(title), company=VALUES(company), description=VALUES(description), deadline=VALUES(deadline), is_active=TRUE`,
      placement
    );
  }

  console.log('Demo curriculum, accounts, student records, and placements are ready.');
} finally {
  await connection.end();
}
