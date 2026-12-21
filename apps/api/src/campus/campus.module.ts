import { Module } from '@nestjs/common';
import {
  AlumniController,
  FinanceController,
  NotificationsController,
  PlacementsController,
  ReportsController
} from './campus.controller';
import { CampusService } from './campus.service';

@Module({
  controllers: [
    PlacementsController,
    FinanceController,
    AlumniController,
    NotificationsController,
    ReportsController
  ],
  providers: [CampusService]
})
export class CampusModule {}
