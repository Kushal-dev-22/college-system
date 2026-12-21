import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Public } from '../auth/public.decorator';
import { Roles } from '../auth/roles.decorator';
import { CreateAdmissionDto } from './dto/create-admission.dto';
import { CreateFacultyDto } from './dto/create-faculty.dto';
import { CreateStudentDto } from './dto/create-student.dto';
import { UpdateAdmissionDto } from './dto/update-admission.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { PeopleService } from './people.service';

@Controller('students')
export class StudentsController {
  constructor(private readonly people: PeopleService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.people.listStudents(user);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() body: CreateStudentDto, @CurrentUser() user: AuthUser) {
    return this.people.createStudent(body, user);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  update(
    @Param('id') id: string,
    @Body() body: UpdateStudentDto,
    @CurrentUser() user: AuthUser
  ) {
    return this.people.updateStudent(id, body, user);
  }
}

@Controller('admissions')
export class AdmissionsController {
  constructor(private readonly people: PeopleService) {}

  @Get()
  @Roles(UserRole.ADMIN)
  list() {
    return this.people.listAdmissions();
  }

  @Public()
  @Post()
  create(@Body() body: CreateAdmissionDto) {
    return this.people.createAdmission(body);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  update(
    @Param('id') id: string,
    @Body() body: UpdateAdmissionDto,
    @CurrentUser() user: AuthUser
  ) {
    return this.people.updateAdmission(id, body, user);
  }

  @Post(':id/enroll')
  @Roles(UserRole.ADMIN)
  enroll(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.people.enrollAdmission(id, user);
  }
}

@Controller('faculty')
export class FacultyController {
  constructor(private readonly people: PeopleService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.FACULTY)
  list() {
    return this.people.listFaculty();
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() body: CreateFacultyDto, @CurrentUser() user: AuthUser) {
    return this.people.createFaculty(body, user);
  }
}
