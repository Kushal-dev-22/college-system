import { Module } from '@nestjs/common';
import {
  AcademicController,
  AssessmentsController,
  AttendanceController,
  ResultsController,
  TimetableController
} from './academic.controller';
import { AcademicService } from './academic.service';

@Module({
  controllers: [
    AcademicController,
    AssessmentsController,
    ResultsController,
    AttendanceController,
    TimetableController
  ],
  providers: [AcademicService]
})
export class AcademicModule {}
