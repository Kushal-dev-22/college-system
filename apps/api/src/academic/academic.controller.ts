import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { AcademicService } from './academic.service';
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

@Controller('academic')
export class AcademicController {
  constructor(private readonly academic: AcademicService) {}

  @Get('catalog')
  @Roles(UserRole.ADMIN, UserRole.FACULTY, UserRole.FINANCE, UserRole.STUDENT)
  catalog() {
    return this.academic.catalog();
  }

  @Post('programs')
  @Roles(UserRole.ADMIN)
  createProgram(@Body() body: CreateProgramDto, @CurrentUser() user: AuthUser) {
    return this.academic.createProgram(body, user);
  }

  @Post('courses')
  @Roles(UserRole.ADMIN)
  createCourse(@Body() body: CreateCourseDto, @CurrentUser() user: AuthUser) {
    return this.academic.createCourse(body, user);
  }

  @Post('semesters')
  @Roles(UserRole.ADMIN)
  createSemester(@Body() body: CreateSemesterDto, @CurrentUser() user: AuthUser) {
    return this.academic.createSemester(body, user);
  }

  @Post('subjects')
  @Roles(UserRole.ADMIN)
  createSubject(@Body() body: CreateSubjectDto, @CurrentUser() user: AuthUser) {
    return this.academic.createSubject(body, user);
  }

  @Post('subject-offerings')
  @Roles(UserRole.ADMIN)
  createSubjectOffering(@Body() body: CreateSubjectOfferingDto, @CurrentUser() user: AuthUser) {
    return this.academic.createSubjectOffering(body, user);
  }

  @Post('enrollments')
  @Roles(UserRole.ADMIN)
  createEnrollment(@Body() body: CreateEnrollmentDto, @CurrentUser() user: AuthUser) {
    return this.academic.createEnrollment(body, user);
  }

  @Post('registrations')
  @Roles(UserRole.ADMIN, UserRole.FACULTY, UserRole.STUDENT)
  registerSubject(@Body() body: RegisterSubjectDto, @CurrentUser() user: AuthUser) {
    return this.academic.registerSubject(body, user);
  }

  @Put('programs/:programId/result-policy')
  @Roles(UserRole.ADMIN)
  setResultPolicy(
    @Param('programId') programId: string,
    @Body() body: ResultPolicyDto,
    @CurrentUser() user: AuthUser
  ) {
    return this.academic.setResultPolicy(programId, body, user);
  }
}

@Controller('assessments')
export class AssessmentsController {
  constructor(private readonly academic: AcademicService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.FACULTY, UserRole.STUDENT)
  list(@Query('courseSemesterSubjectId') courseSemesterSubjectId?: string) {
    return this.academic.listAssessments(courseSemesterSubjectId);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.FACULTY)
  create(@Body() body: CreateAssessmentDto, @CurrentUser() user: AuthUser) {
    return this.academic.createAssessment(body, user);
  }

  @Post(':id/scores')
  @Roles(UserRole.ADMIN, UserRole.FACULTY)
  enterScore(
    @Param('id') id: string,
    @Body() body: EnterScoreDto,
    @CurrentUser() user: AuthUser
  ) {
    return this.academic.enterScore(id, body, user);
  }
}

@Controller('results')
export class ResultsController {
  constructor(private readonly academic: AcademicService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.FACULTY, UserRole.STUDENT)
  list(@CurrentUser() user: AuthUser) {
    return this.academic.listResults(user);
  }

  @Post('recalculate/:courseSemesterSubjectId')
  @Roles(UserRole.ADMIN, UserRole.FACULTY)
  recalculate(
    @Param('courseSemesterSubjectId') courseSemesterSubjectId: string,
    @CurrentUser() user: AuthUser
  ) {
    return this.academic.recalculateResults(courseSemesterSubjectId, user);
  }

  @Post(':id/approve')
  @Roles(UserRole.ADMIN)
  approve(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.academic.transitionResult(id, 'approve', user);
  }

  @Post(':id/publish')
  @Roles(UserRole.ADMIN)
  publish(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.academic.transitionResult(id, 'publish', user);
  }
}

@Controller('attendance')
export class AttendanceController {
  constructor(private readonly academic: AcademicService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.FACULTY, UserRole.STUDENT)
  list(@CurrentUser() user: AuthUser) {
    return this.academic.listAttendance(user);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.FACULTY)
  create(@Body() body: CreateAttendanceDto, @CurrentUser() user: AuthUser) {
    return this.academic.createAttendance(body, user);
  }
}

@Controller('timetable')
export class TimetableController {
  constructor(private readonly academic: AcademicService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.FACULTY, UserRole.STUDENT)
  list(@Query('semesterId') semesterId?: string) {
    return this.academic.listTimetable(semesterId);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.FACULTY)
  create(@Body() body: CreateTimetableSlotDto, @CurrentUser() user: AuthUser) {
    return this.academic.createTimetableSlot(body, user);
  }
}
