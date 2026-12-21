import { PrismaClient, UserRole } from '@prisma/client';
import { hash } from 'bcryptjs';

const prisma = new PrismaClient();
const demoPassword = 'CollegeDemo!2025';

async function seed(): Promise<void> {
  const passwordHash = await hash(demoPassword, 12);
  const program = await prisma.program.upsert({
    where: { code: 'BSC-CS' },
    create: {
      code: 'BSC-CS',
      name: 'BSc Computer Science',
      department: 'Computing',
      durationYears: 3
    },
    update: {}
  });
  const course = await prisma.course.upsert({
    where: { code: 'CS101' },
    create: { code: 'CS101', name: 'Programming Fundamentals', credits: 4, programId: program.id },
    update: { programId: program.id }
  });
  const semester = await prisma.semester.upsert({
    where: { programId_number_academicYear: { programId: program.id, number: 1, academicYear: '2026-27' } },
    create: {
      name: 'Semester 1',
      number: 1,
      academicYear: '2026-27',
      programId: program.id
    },
    update: {}
  });
  const subject = await prisma.subject.upsert({
    where: { code: 'CS101' },
    create: { code: 'CS101', name: 'Programming Fundamentals', credits: 4 },
    update: {}
  });
  const courseSubject = await prisma.courseSemesterSubject.upsert({
    where: {
      courseId_semesterId_subjectId: {
        courseId: course.id,
        semesterId: semester.id,
        subjectId: subject.id
      }
    },
    create: { courseId: course.id, semesterId: semester.id, subjectId: subject.id },
    update: {}
  });

  await prisma.resultPolicy.upsert({
    where: { programId: program.id },
    create: {
      programId: program.id,
      passPercentage: 40,
      decimalPlaces: 2,
      roundingMode: 'HALF_UP',
      gradeBands: {
        create: [
          { minimumPercent: 80, maximumPercent: 100, grade: 'A' },
          { minimumPercent: 70, maximumPercent: 79.9999, grade: 'B' },
          { minimumPercent: 60, maximumPercent: 69.9999, grade: 'C' },
          { minimumPercent: 50, maximumPercent: 59.9999, grade: 'D' },
          { minimumPercent: 0, maximumPercent: 49.9999, grade: 'F' }
        ]
      }
    },
    update: {}
  });

  const admin = await prisma.user.upsert({
    where: { email: 'admin@college.local' },
    create: {
      name: 'Campus Administrator',
      email: 'admin@college.local',
      passwordHash,
      role: UserRole.ADMIN
    },
    update: { passwordHash, role: UserRole.ADMIN, isActive: true }
  });
  const facultyUser = await prisma.user.upsert({
    where: { email: 'faculty@college.local' },
    create: {
      name: 'Jordan Lee',
      email: 'faculty@college.local',
      passwordHash,
      role: UserRole.FACULTY
    },
    update: { passwordHash, role: UserRole.FACULTY, isActive: true }
  });
  const financeUser = await prisma.user.upsert({
    where: { email: 'finance@college.local' },
    create: {
      name: 'Finance Office',
      email: 'finance@college.local',
      passwordHash,
      role: UserRole.FINANCE
    },
    update: { passwordHash, role: UserRole.FINANCE, isActive: true }
  });
  void admin;
  void financeUser;

  const faculty = await prisma.faculty.upsert({
    where: { employeeNo: 'FAC-001' },
    create: {
      employeeNo: 'FAC-001',
      firstName: 'Jordan',
      lastName: 'Lee',
      email: 'faculty@college.local',
      department: 'Computing',
      title: 'Lecturer',
      userId: facultyUser.id
    },
    update: { userId: facultyUser.id }
  });

  const studentUser = await prisma.user.upsert({
    where: { email: 'student@college.local' },
    create: {
      name: 'Alex Morgan',
      email: 'student@college.local',
      passwordHash,
      role: UserRole.STUDENT
    },
    update: { passwordHash, role: UserRole.STUDENT, isActive: true }
  });
  const student = await prisma.student.upsert({
    where: { registerNo: '2026-CS-001' },
    create: {
      userId: studentUser.id,
      registerNo: '2026-CS-001',
      firstName: 'Alex',
      lastName: 'Morgan',
      email: 'student@college.local',
      admissionYear: 2026,
      programId: program.id
    },
    update: { userId: studentUser.id, programId: program.id }
  });

  await prisma.studentSemesterEnrollment.upsert({
    where: { studentId_semesterId: { studentId: student.id, semesterId: semester.id } },
    create: { studentId: student.id, semesterId: semester.id },
    update: {}
  });
  await prisma.studentSubjectRegistration.upsert({
    where: {
      studentId_courseSemesterSubjectId: {
        studentId: student.id,
        courseSemesterSubjectId: courseSubject.id
      }
    },
    create: { studentId: student.id, courseSemesterSubjectId: courseSubject.id },
    update: {}
  });

  const internal = await prisma.assessment.upsert({
    where: {
      courseSemesterSubjectId_type_title: {
        courseSemesterSubjectId: courseSubject.id,
        type: 'INTERNAL',
        title: 'Internal assessment'
      }
    },
    create: {
      courseSemesterSubjectId: courseSubject.id,
      title: 'Internal assessment',
      type: 'INTERNAL',
      weightPercent: 20,
      maxMarks: 20,
      passMarks: 8,
      dueAt: new Date('2026-11-30T00:00:00.000Z')
    },
    update: {}
  });
  const external = await prisma.assessment.upsert({
    where: {
      courseSemesterSubjectId_type_title: {
        courseSemesterSubjectId: courseSubject.id,
        type: 'EXTERNAL',
        title: 'End-semester examination'
      }
    },
    create: {
      courseSemesterSubjectId: courseSubject.id,
      title: 'End-semester examination',
      type: 'EXTERNAL',
      weightPercent: 80,
      maxMarks: 80,
      passMarks: 32,
      dueAt: new Date('2026-12-10T00:00:00.000Z')
    },
    update: {}
  });

  await prisma.assessmentScore.upsert({
    where: { assessmentId_studentId: { assessmentId: internal.id, studentId: student.id } },
    create: { assessmentId: internal.id, studentId: student.id, marks: 17 },
    update: { marks: 17 }
  });
  await prisma.assessmentScore.upsert({
    where: { assessmentId_studentId: { assessmentId: external.id, studentId: student.id } },
    create: { assessmentId: external.id, studentId: student.id, marks: 68 },
    update: { marks: 68 }
  });

  const admission = await prisma.admissionApplication.upsert({
    where: { applicationNo: 'ADM-DEMO-001' },
    create: {
      applicationNo: 'ADM-DEMO-001',
      firstName: 'Taylor',
      lastName: 'Patel',
      email: 'taylor.patel@example.test',
      programId: program.id,
      status: 'UNDER_REVIEW'
    },
    update: { programId: program.id }
  });

  const invoice = await prisma.invoice.upsert({
    where: { invoiceNo: 'INV-DEMO-001' },
    create: {
      invoiceNo: 'INV-DEMO-001',
      studentId: student.id,
      description: 'Semester 1 tuition',
      amount: 1250,
      dueAt: new Date('2027-01-15T00:00:00.000Z'),
      status: 'DUE'
    },
    update: { studentId: student.id }
  });

  const opportunity = await prisma.placementOpportunity.findFirst({
    where: { title: 'Graduate software engineer', employer: 'Northstar Labs' }
  });
  if (!opportunity) {
    await prisma.placementOpportunity.create({
      data: {
        title: 'Graduate software engineer',
        employer: 'Northstar Labs',
        location: 'Bengaluru / Hybrid',
        type: 'FULL_TIME',
        description: 'Entry-level opportunity for graduates interested in application development.',
        applicationDeadline: new Date('2027-03-31T23:59:59.000Z')
      }
    });
  }

  const attendanceDate = new Date('2026-12-15T09:00:00.000Z');
  let attendance = await prisma.attendanceSession.findFirst({
    where: { courseSemesterSubjectId: courseSubject.id, sessionDate: attendanceDate }
  });
  if (!attendance) {
    attendance = await prisma.attendanceSession.create({
      data: {
        courseSemesterSubjectId: courseSubject.id,
        facultyId: faculty.id,
        sessionDate: attendanceDate,
        topic: 'Introduction to programming',
        records: { create: [{ studentId: student.id, status: 'PRESENT' }] }
      }
    });
  }

  const slot = await prisma.timetableSlot.findFirst({
    where: {
      courseSemesterSubjectId: courseSubject.id,
      weekday: 1,
      startsAt: '09:00',
      endsAt: '10:00'
    }
  });
  if (!slot) {
    await prisma.timetableSlot.create({
      data: {
        courseSemesterSubjectId: courseSubject.id,
        facultyId: faculty.id,
        weekday: 1,
        startsAt: '09:00',
        endsAt: '10:00',
        room: 'Lab 1'
      }
    });
  }

  const graduate = await prisma.student.upsert({
    where: { registerNo: '2022-CS-ALUM-01' },
    create: {
      registerNo: '2022-CS-ALUM-01',
      firstName: 'Sam',
      lastName: 'Rivera',
      email: 'sam.rivera@example.test',
      admissionYear: 2022,
      status: 'GRADUATED',
      programId: program.id
    },
    update: { status: 'GRADUATED', programId: program.id }
  });
  await prisma.alumniProfile.upsert({
    where: { studentId: graduate.id },
    create: {
      studentId: graduate.id,
      graduationYear: 2025,
      currentEmployer: 'Example Studio',
      currentRole: 'Software Developer'
    },
    update: { graduationYear: 2025 }
  });

  const notification = await prisma.notification.findFirst({
    where: { title: 'Welcome to CampusFlow', userId: null }
  });
  if (!notification) {
    await prisma.notification.create({
      data: {
        title: 'Welcome to CampusFlow',
        body: 'Your campus workspace is ready. Check the timetable, results, and placement board.',
        category: 'CAMPUS'
      }
    });
  }

  console.info(`Seeded demo accounts and sample data. Admission: ${admission.applicationNo}; invoice: ${invoice.invoiceNo}.`);
}

seed()
  .catch((error: unknown) => {
    console.error('Demo seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
