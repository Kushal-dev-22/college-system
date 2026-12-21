import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException
} from '@nestjs/common';
import {
  AdmissionStatus,
  AssessmentType,
  Prisma,
  ResultState,
  StudentSubjectResult,
  UserRole
} from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { writeAudit } from '../common/audit';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAssessmentDto } from './dto/create-assessment.dto';
import { CreateAttendanceDto } from './dto/create-attendance.dto';
import { CreateCourseDto } from './dto/create-course.dto';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';
import { CreateProgramDto } from './dto/create-program.dto';
import { CreateSemesterDto } from './dto/create-semester.dto';
import { CreateSubjectDto } from './dto/create-subject.dto';
import { CreateSubjectOfferingDto } from './dto/create-subject-offering.dto';
import { CreateTimetableSlotDto } from './dto/create-timetable-slot.dto';
import { EnterScoreDto } from './dto/enter-score.dto';
import { RegisterSubjectDto } from './dto/register-subject.dto';
import { ResultPolicyDto } from './dto/result-policy.dto';
import { calculateSubjectOutcome } from './result-calculation';

@Injectable()
export class AcademicService {
  constructor(private readonly prisma: PrismaService) {}

  async catalog() {
    const [programs, courseSubjects, subjects] = await Promise.all([
      this.prisma.program.findMany({
        include: {
          courses: true,
          semesters: { orderBy: [{ academicYear: 'desc' }, { number: 'asc' }] },
          resultPolicy: { include: { gradeBands: true } }
        },
        orderBy: { name: 'asc' }
      }),
      this.prisma.courseSemesterSubject.findMany({
        include: {
          course: { select: { id: true, code: true, name: true, programId: true } },
          semester: { select: { id: true, name: true, number: true, academicYear: true } },
          subject: true
        },
        orderBy: [{ semesterId: 'asc' }, { subject: { name: 'asc' } }]
      }),
      this.prisma.subject.findMany({ orderBy: { name: 'asc' } })
    ]);
    return { programs, courseSubjects, subjects };
  }

  async createProgram(input: CreateProgramDto, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const program = await tx.program.create({ data: input });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'created',
        entity: 'Program',
        entityId: program.id
      });
      return program;
    });
  }

  async createCourse(input: CreateCourseDto, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const course = await tx.course.create({ data: input });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'created',
        entity: 'Course',
        entityId: course.id
      });
      return course;
    });
  }

  async createSemester(input: CreateSemesterDto, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const semester = await tx.semester.create({ data: input });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'created',
        entity: 'Semester',
        entityId: semester.id
      });
      return semester;
    });
  }

  async createSubject(input: CreateSubjectDto, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const subject = await tx.subject.create({ data: input });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'created',
        entity: 'Subject',
        entityId: subject.id
      });
      return subject;
    });
  }

  async createSubjectOffering(input: CreateSubjectOfferingDto, actor: AuthUser) {
    const [course, semester] = await Promise.all([
      this.prisma.course.findUnique({ where: { id: input.courseId }, select: { programId: true } }),
      this.prisma.semester.findUnique({ where: { id: input.semesterId }, select: { programId: true } })
    ]);
    if (!course || !semester) throw new NotFoundException('Course or semester was not found');
    if (semester.programId && course.programId !== semester.programId) {
      throw new BadRequestException('The course and semester must belong to the same program');
    }

    return this.prisma.$transaction(async (tx) => {
      const offering = await tx.courseSemesterSubject.create({
        data: input,
        include: { course: true, semester: true, subject: true }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'created',
        entity: 'CourseSemesterSubject',
        entityId: offering.id
      });
      return offering;
    });
  }

  async createEnrollment(input: CreateEnrollmentDto, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const enrollment = await tx.studentSemesterEnrollment.create({
        data: { studentId: input.studentId, semesterId: input.semesterId }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'enrolled',
        entity: 'StudentSemesterEnrollment',
        entityId: enrollment.id
      });
      return enrollment;
    });
  }

  async registerSubject(input: RegisterSubjectDto, actor: AuthUser) {
    const studentId = actor.role === UserRole.STUDENT ? actor.studentId : input.studentId;
    if (!studentId) throw new BadRequestException('A student record must be selected');

    return this.prisma.$transaction(async (tx) => {
      const courseSubject = await tx.courseSemesterSubject.findUnique({
        where: { id: input.courseSemesterSubjectId },
        select: { semesterId: true, course: { select: { programId: true } } }
      });
      if (!courseSubject) throw new NotFoundException('Course subject was not found');

      const student = await tx.student.findUnique({
        where: { id: studentId },
        select: { programId: true }
      });
      if (!student) throw new NotFoundException('Student was not found');
      if (student.programId !== courseSubject.course.programId) {
        throw new BadRequestException('The student and course must belong to the same program');
      }

      const enrollment = await tx.studentSemesterEnrollment.findUnique({
        where: { studentId_semesterId: { studentId, semesterId: courseSubject.semesterId } }
      });
      if (!enrollment || enrollment.status !== 'ENROLLED') {
        throw new BadRequestException('The student must be enrolled in this semester first');
      }

      const registration = await tx.studentSubjectRegistration.create({
        data: { studentId, courseSemesterSubjectId: input.courseSemesterSubjectId },
        include: {
          courseSemesterSubject: {
            include: { subject: true, semester: true, course: true }
          }
        }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'registered',
        entity: 'StudentSubjectRegistration',
        entityId: registration.id
      });
      return registration;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  listAssessments(courseSemesterSubjectId?: string) {
    return this.prisma.assessment.findMany({
      where: courseSemesterSubjectId ? { courseSemesterSubjectId } : undefined,
      include: {
        courseSemesterSubject: {
          include: { subject: true, semester: true, course: true }
        },
        _count: { select: { scores: true } }
      },
      orderBy: [{ dueAt: 'asc' }, { title: 'asc' }]
    });
  }

  async createAssessment(input: CreateAssessmentDto, actor: AuthUser) {
    if (input.passMarks > input.maxMarks) {
      throw new BadRequestException('Assessment pass marks cannot exceed its maximum marks');
    }
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.assessment.findMany({
        where: {
          courseSemesterSubjectId: input.courseSemesterSubjectId,
          type: input.type
        },
        select: { weightPercent: true }
      });
      const totalWeight =
        existing.reduce((sum, assessment) => sum + Number(assessment.weightPercent), 0) +
        input.weightPercent;
      if (totalWeight > 100) {
        throw new BadRequestException('Assessment weights for each assessment type cannot exceed 100%');
      }

      const assessment = await tx.assessment.create({
        data: {
          ...input,
          dueAt: input.dueAt ? new Date(input.dueAt) : null,
          weightPercent: new Prisma.Decimal(input.weightPercent),
          maxMarks: new Prisma.Decimal(input.maxMarks),
          passMarks: new Prisma.Decimal(input.passMarks)
        }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'created',
        entity: 'Assessment',
        entityId: assessment.id
      });
      return assessment;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async enterScore(assessmentId: string, input: EnterScoreDto, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const assessment = await tx.assessment.findUnique({
        where: { id: assessmentId },
        select: { id: true, maxMarks: true, courseSemesterSubjectId: true }
      });
      if (!assessment) throw new NotFoundException('Assessment was not found');
      if (input.marks > Number(assessment.maxMarks)) {
        throw new BadRequestException('Marks cannot exceed the assessment maximum');
      }
      const registered = await tx.studentSubjectRegistration.findUnique({
        where: {
          studentId_courseSemesterSubjectId: {
            studentId: input.studentId,
            courseSemesterSubjectId: assessment.courseSemesterSubjectId
          }
        }
      });
      if (!registered) throw new BadRequestException('The student is not registered for this subject');

      const currentResult = await tx.studentSubjectResult.findUnique({
        where: {
          studentId_courseSemesterSubjectId: {
            studentId: input.studentId,
            courseSemesterSubjectId: assessment.courseSemesterSubjectId
          }
        },
        select: { state: true }
      });
      if (currentResult && currentResult.state !== ResultState.DRAFT) {
        throw new ConflictException('Marks cannot change after a result is approved or published');
      }

      const score = await tx.assessmentScore.upsert({
        where: { assessmentId_studentId: { assessmentId, studentId: input.studentId } },
        create: {
          assessmentId,
          studentId: input.studentId,
          marks: new Prisma.Decimal(input.marks),
          feedback: input.feedback
        },
        update: {
          marks: new Prisma.Decimal(input.marks),
          feedback: input.feedback
        }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'score-entered',
        entity: 'AssessmentScore',
        entityId: score.id
      });
      return score;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async setResultPolicy(programId: string, input: ResultPolicyDto, actor: AuthUser) {
    if (!['HALF_UP', 'FLOOR', 'CEIL', 'TRUNC'].includes(input.roundingMode)) {
      throw new BadRequestException('Rounding mode must be HALF_UP, FLOOR, CEIL, or TRUNC');
    }
    const bands = [...input.gradeBands].sort((a, b) => a.minimumPercent - b.minimumPercent);
    for (let index = 0; index < bands.length; index += 1) {
      const band = bands[index];
      if (band.minimumPercent > band.maximumPercent) {
        throw new BadRequestException('Each grade band minimum must be less than or equal to its maximum');
      }
      if (index > 0 && bands[index - 1].maximumPercent >= band.minimumPercent) {
        throw new BadRequestException('Grade bands cannot overlap');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const program = await tx.program.findUnique({ where: { id: programId }, select: { id: true } });
      if (!program) throw new NotFoundException('Program was not found');
      const policy = await tx.resultPolicy.upsert({
        where: { programId },
        create: {
          programId,
          passPercentage: new Prisma.Decimal(input.passPercentage),
          decimalPlaces: input.decimalPlaces,
          roundingMode: input.roundingMode,
          gradeBands: {
            create: bands.map((band) => ({
              minimumPercent: new Prisma.Decimal(band.minimumPercent),
              maximumPercent: new Prisma.Decimal(band.maximumPercent),
              grade: band.grade
            }))
          }
        },
        update: {
          passPercentage: new Prisma.Decimal(input.passPercentage),
          decimalPlaces: input.decimalPlaces,
          roundingMode: input.roundingMode,
          gradeBands: {
            deleteMany: {},
            create: bands.map((band) => ({
              minimumPercent: new Prisma.Decimal(band.minimumPercent),
              maximumPercent: new Prisma.Decimal(band.maximumPercent),
              grade: band.grade
            }))
          }
        },
        include: { gradeBands: true }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'policy-updated',
        entity: 'ResultPolicy',
        entityId: policy.id
      });
      return policy;
    });
  }

  async recalculateResults(courseSemesterSubjectId: string, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const courseSubject = await tx.courseSemesterSubject.findUnique({
        where: { id: courseSemesterSubjectId },
        include: {
          course: { include: { program: { include: { resultPolicy: { include: { gradeBands: true } } } } } },
          assessments: { include: { scores: true } },
          registrations: { include: { student: true } }
        }
      });
      if (!courseSubject) throw new NotFoundException('Course subject was not found');
      const policy = courseSubject.course.program.resultPolicy;
      if (!policy) throw new BadRequestException('Configure a result policy for the program first');
      if (!courseSubject.assessments.length || !courseSubject.registrations.length) {
        throw new BadRequestException('Assessments and student subject registrations are required');
      }

      const outputs: StudentSubjectResult[] = [];
      for (const registration of courseSubject.registrations) {
        const assessmentMarks = courseSubject.assessments.map((assessment) => {
          const score = assessment.scores.find((item) => item.studentId === registration.studentId);
          if (!score) {
            throw new BadRequestException(
              `Assessment marks are incomplete for student ${registration.student.registerNo}`
            );
          }
          return {
            marks: Number(score.marks),
            maxMarks: Number(assessment.maxMarks),
            passMarks: Number(assessment.passMarks),
            weightPercent: Number(assessment.weightPercent)
          };
        });
        const outcome = calculateSubjectOutcome(
          assessmentMarks,
          {
            passPercentage: Number(policy.passPercentage),
            decimalPlaces: policy.decimalPlaces,
            roundingMode: policy.roundingMode
          },
          policy.gradeBands.map((band) => ({
            minimumPercent: Number(band.minimumPercent),
            maximumPercent: Number(band.maximumPercent),
            grade: band.grade
          }))
        );

        const current = await tx.studentSubjectResult.findUnique({
          where: {
            studentId_courseSemesterSubjectId: {
              studentId: registration.studentId,
              courseSemesterSubjectId
            }
          },
          select: { id: true, state: true }
        });
        if (current && current.state !== ResultState.DRAFT) {
          throw new ConflictException(
            `Result for ${registration.student.registerNo} is already ${current.state.toLowerCase()}`
          );
        }

        const result = await tx.studentSubjectResult.upsert({
          where: {
            studentId_courseSemesterSubjectId: {
              studentId: registration.studentId,
              courseSemesterSubjectId
            }
          },
          create: {
            studentId: registration.studentId,
            courseSemesterSubjectId,
            totalMarks: new Prisma.Decimal(outcome.totalMarks.toFixed(4)),
            maximumMarks: new Prisma.Decimal(outcome.maximumMarks.toFixed(4)),
            percentage: new Prisma.Decimal(outcome.percentage.toFixed(4)),
            grade: outcome.grade,
            passed: outcome.passed,
            events: {
              create: {
                actorId: actor.id,
                action: 'calculated',
                nextState: ResultState.DRAFT
              }
            }
          },
          update: {
            totalMarks: new Prisma.Decimal(outcome.totalMarks.toFixed(4)),
            maximumMarks: new Prisma.Decimal(outcome.maximumMarks.toFixed(4)),
            percentage: new Prisma.Decimal(outcome.percentage.toFixed(4)),
            grade: outcome.grade,
            passed: outcome.passed,
            events: {
              create: {
                actorId: actor.id,
                action: 'recalculated',
                previousState: ResultState.DRAFT,
                nextState: ResultState.DRAFT
              }
            }
          }
        });
        await writeAudit(tx, {
          actorId: actor.id,
          action: current ? 'result-recalculated' : 'result-calculated',
          entity: 'StudentSubjectResult',
          entityId: result.id
        });
        outputs.push(result);
      }
      return outputs;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  listResults(user: AuthUser) {
    return this.prisma.studentSubjectResult.findMany({
      where:
        user.role === UserRole.STUDENT
          ? { studentId: user.studentId ?? '', state: ResultState.PUBLISHED }
          : undefined,
      include: {
        student: { select: { id: true, registerNo: true, firstName: true, lastName: true } },
        courseSemesterSubject: {
          include: {
            subject: true,
            course: true,
            semester: true
          }
        },
        events: { orderBy: { createdAt: 'asc' } }
      },
      orderBy: [{ updatedAt: 'desc' }]
    });
  }

  async transitionResult(id: string, action: 'approve' | 'publish', actor: AuthUser) {
    const expectedState = action === 'approve' ? ResultState.DRAFT : ResultState.APPROVED;
    const nextState = action === 'approve' ? ResultState.APPROVED : ResultState.PUBLISHED;

    return this.prisma.$transaction(async (tx) => {
      const result = await tx.studentSubjectResult.findUnique({
        where: { id },
        select: { id: true, state: true }
      });
      if (!result) throw new NotFoundException('Result was not found');
      if (result.state !== expectedState) {
        throw new ConflictException(
          `Only ${expectedState.toLowerCase()} results can be ${action}d`
        );
      }

      const update = await tx.studentSubjectResult.updateMany({
        where: { id, state: expectedState },
        data: {
          state: nextState,
          approvedById: action === 'approve' ? actor.id : undefined,
          publishedAt: action === 'publish' ? new Date() : undefined
        }
      });
      if (update.count !== 1) throw new ConflictException('The result changed during this operation');

      await tx.resultEvent.create({
        data: {
          resultId: id,
          actorId: actor.id,
          action,
          previousState: expectedState,
          nextState
        }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: `result-${action}d`,
        entity: 'StudentSubjectResult',
        entityId: id,
        details: { previousState: expectedState, nextState }
      });
      return tx.studentSubjectResult.findUniqueOrThrow({ where: { id } });
    });
  }

  async createAttendance(input: CreateAttendanceDto, actor: AuthUser) {
    const studentIds = input.records.map((record) => record.studentId);
    if (new Set(studentIds).size !== studentIds.length) {
      throw new BadRequestException('Each student may appear only once in an attendance session');
    }
    const registrations = await this.prisma.studentSubjectRegistration.count({
      where: {
        courseSemesterSubjectId: input.courseSemesterSubjectId,
        studentId: { in: studentIds }
      }
    });
    if (registrations !== studentIds.length) {
      throw new BadRequestException('Attendance can only be recorded for registered students');
    }
    const faculty = actor.role === UserRole.FACULTY
      ? await this.prisma.faculty.findUnique({ where: { userId: actor.id }, select: { id: true } })
      : null;

    return this.prisma.$transaction(async (tx) => {
      const session = await tx.attendanceSession.create({
        data: {
          courseSemesterSubjectId: input.courseSemesterSubjectId,
          facultyId: faculty?.id,
          sessionDate: new Date(input.sessionDate),
          topic: input.topic,
          records: {
            create: input.records.map((record) => ({
              studentId: record.studentId,
              status: record.status,
              note: record.note
            }))
          }
        },
        include: {
          records: { include: { student: { select: { registerNo: true, firstName: true, lastName: true } } } }
        }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'attendance-recorded',
        entity: 'AttendanceSession',
        entityId: session.id,
        details: { recordCount: session.records.length }
      });
      return session;
    });
  }

  listAttendance(user: AuthUser) {
    return this.prisma.attendanceSession.findMany({
      where: user.role === UserRole.STUDENT ? { records: { some: { studentId: user.studentId ?? '' } } } : undefined,
      include: {
        courseSemesterSubject: {
          include: { subject: true, course: true, semester: true }
        },
        records: {
          where: user.role === UserRole.STUDENT ? { studentId: user.studentId ?? '' } : undefined,
          include: { student: { select: { id: true, registerNo: true, firstName: true, lastName: true } } }
        }
      },
      orderBy: { sessionDate: 'desc' },
      take: 100
    });
  }

  async createTimetableSlot(input: CreateTimetableSlotDto, actor: AuthUser) {
    if (input.startsAt >= input.endsAt) {
      throw new BadRequestException('Timetable start time must be earlier than end time');
    }
    return this.prisma.$transaction(async (tx) => {
      const collision = await tx.timetableSlot.findFirst({
        where: {
          weekday: input.weekday,
          AND: [{ startsAt: { lt: input.endsAt } }, { endsAt: { gt: input.startsAt } }],
          OR: [
            { courseSemesterSubjectId: input.courseSemesterSubjectId },
            ...(input.facultyId ? [{ facultyId: input.facultyId }] : []),
            ...(input.room ? [{ room: input.room }] : [])
          ]
        }
      });
      if (collision) throw new ConflictException('This time overlaps an existing class, faculty, or room booking');

      const slot = await tx.timetableSlot.create({
        data: input,
        include: { courseSemesterSubject: { include: { subject: true, course: true, semester: true } }, faculty: true }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'created',
        entity: 'TimetableSlot',
        entityId: slot.id
      });
      return slot;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  listTimetable(semesterId?: string) {
    return this.prisma.timetableSlot.findMany({
      where: semesterId ? { courseSemesterSubject: { semesterId } } : undefined,
      include: {
        courseSemesterSubject: { include: { subject: true, course: true, semester: true } },
        faculty: true
      },
      orderBy: [{ weekday: 'asc' }, { startsAt: 'asc' }]
    });
  }
}
