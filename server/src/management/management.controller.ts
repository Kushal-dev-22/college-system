import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { Roles } from '../auth/auth.decorator.js';
import {
  CreateCourseDto,
  CreatePlacementDto,
  CreateStudentDto,
  RecordDto
} from './management.dto.js';
import { ManagementService } from './management.service.js';

@Controller('api/management')
@Roles('MANAGEMENT')
export class ManagementController {
  constructor(private readonly management: ManagementService) {}

  @Get('dashboard')
  dashboard() {
    return this.management.dashboard();
  }

  @Get('students')
  students() {
    return this.management.listStudents();
  }

  @Post('students')
  createStudent(@Body() body: CreateStudentDto) {
    return this.management.createStudent(body);
  }

  @Get('catalog')
  catalog() {
    return this.management.catalog();
  }

  @Post('catalog')
  addCourse(@Body() body: CreateCourseDto) {
    return this.management.addCourse(body);
  }

  @Get('placements')
  placements() {
    return this.management.placements();
  }

  @Post('placements')
  createPlacement(@Body() body: CreatePlacementDto) {
    return this.management.createPlacement(body);
  }

  @Put('records/:enrollmentId')
  updateRecord(@Param('enrollmentId') enrollmentId: string, @Body() body: RecordDto) {
    return this.management.updateRecord(enrollmentId, body);
  }

  @Post('students/:studentId/promote')
  promoteStudent(@Param('studentId') studentId: string) {
    return this.management.promoteStudent(studentId);
  }

  @Post('students/:studentId/backlogs/:enrollmentId/retake')
  addRetake(
    @Param('studentId') studentId: string,
    @Param('enrollmentId') enrollmentId: string
  ) {
    return this.management.addBacklogRetake(studentId, enrollmentId);
  }
}
