import { Controller, Get, Req } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/auth.guard.js';
import { Roles } from '../auth/auth.decorator.js';
import { StudentService } from './student.service.js';

@Controller('api/student')
@Roles('STUDENT')
export class StudentController {
  constructor(private readonly students: StudentService) {}

  @Get('dashboard')
  dashboard(@Req() request: AuthenticatedRequest) {
    return this.students.dashboard(request.user!.sub);
  }
}
