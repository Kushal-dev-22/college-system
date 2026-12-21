import { Body, Controller, Get, Param, Patch, Post, Res } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Response } from 'express';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { CampusService } from './campus.service';
import { CreateAlumniDto } from './dto/create-alumni.dto';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { CreateOpportunityDto } from './dto/create-opportunity.dto';
import { RecordPaymentDto } from './dto/record-payment.dto';
import { UpdatePlacementApplicationDto } from './dto/update-placement-application.dto';

@Controller('placements')
export class PlacementsController {
  constructor(private readonly campus: CampusService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.FACULTY, UserRole.STUDENT)
  opportunities() {
    return this.campus.listOpportunities();
  }

  @Post()
  @Roles(UserRole.ADMIN)
  createOpportunity(@Body() body: CreateOpportunityDto, @CurrentUser() user: AuthUser) {
    return this.campus.createOpportunity(body, user);
  }

  @Get('applications')
  @Roles(UserRole.ADMIN, UserRole.FACULTY, UserRole.STUDENT)
  applications(@CurrentUser() user: AuthUser) {
    return this.campus.listPlacementApplications(user);
  }

  @Post(':id/apply')
  @Roles(UserRole.STUDENT)
  apply(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.campus.applyToOpportunity(id, user);
  }

  @Patch('applications/:id')
  @Roles(UserRole.ADMIN)
  updateApplication(
    @Param('id') id: string,
    @Body() body: UpdatePlacementApplicationDto,
    @CurrentUser() user: AuthUser
  ) {
    return this.campus.updatePlacementApplication(id, body, user);
  }
}

@Controller('finance')
export class FinanceController {
  constructor(private readonly campus: CampusService) {}

  @Get('invoices')
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.STUDENT)
  invoices(@CurrentUser() user: AuthUser) {
    return this.campus.listInvoices(user);
  }

  @Post('invoices')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  createInvoice(@Body() body: CreateInvoiceDto, @CurrentUser() user: AuthUser) {
    return this.campus.createInvoice(body, user);
  }

  @Post('invoices/:id/payments')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  recordPayment(
    @Param('id') id: string,
    @Body() body: RecordPaymentDto,
    @CurrentUser() user: AuthUser
  ) {
    return this.campus.recordPayment(id, body, user);
  }
}

@Controller('alumni')
export class AlumniController {
  constructor(private readonly campus: CampusService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.FACULTY, UserRole.STUDENT)
  list(@CurrentUser() user: AuthUser) {
    return this.campus.listAlumni(user);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.STUDENT)
  create(@Body() body: CreateAlumniDto, @CurrentUser() user: AuthUser) {
    return this.campus.createAlumniProfile(body, user);
  }
}

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly campus: CampusService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.FACULTY, UserRole.FINANCE, UserRole.STUDENT)
  list(@CurrentUser() user: AuthUser) {
    return this.campus.listNotifications(user);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() body: CreateNotificationDto, @CurrentUser() user: AuthUser) {
    return this.campus.createNotification(body, user);
  }

  @Post(':id/read')
  @Roles(UserRole.ADMIN, UserRole.FACULTY, UserRole.FINANCE, UserRole.STUDENT)
  markRead(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.campus.markNotificationRead(id, user);
  }
}

@Controller('reports')
export class ReportsController {
  constructor(private readonly campus: CampusService) {}

  @Get('students.csv')
  @Roles(UserRole.ADMIN, UserRole.FACULTY)
  async students(@Res({ passthrough: true }) response: Response): Promise<string> {
    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader('Content-Disposition', 'attachment; filename="students.csv"');
    return this.campus.studentsCsv();
  }

  @Get('attendance.csv')
  @Roles(UserRole.ADMIN, UserRole.FACULTY)
  async attendance(@Res({ passthrough: true }) response: Response): Promise<string> {
    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader('Content-Disposition', 'attachment; filename="attendance.csv"');
    return this.campus.attendanceCsv();
  }

  @Get('results.csv')
  @Roles(UserRole.ADMIN, UserRole.FACULTY)
  async results(@Res({ passthrough: true }) response: Response): Promise<string> {
    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader('Content-Disposition', 'attachment; filename="results.csv"');
    return this.campus.resultsCsv();
  }
}
