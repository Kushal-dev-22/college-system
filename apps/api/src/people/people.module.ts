import { Module } from '@nestjs/common';
import { AdmissionsController, FacultyController, StudentsController } from './people.controller';
import { PeopleService } from './people.service';

@Module({
  controllers: [StudentsController, AdmissionsController, FacultyController],
  providers: [PeopleService]
})
export class PeopleModule {}
