import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException
} from '@nestjs/common';
import {
  InvoiceStatus,
  Prisma,
  StudentStatus,
  UserRole
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AuthUser } from '../auth/auth.types';
import { writeAudit } from '../common/audit';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAlumniDto } from './dto/create-alumni.dto';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { CreateOpportunityDto } from './dto/create-opportunity.dto';
import { RecordPaymentDto } from './dto/record-payment.dto';
import { UpdatePlacementApplicationDto } from './dto/update-placement-application.dto';
import { toCsv } from './csv';

@Injectable()
export class CampusService {
  constructor(private readonly prisma: PrismaService) {}

  listOpportunities() {
    return this.prisma.placementOpportunity.findMany({
      where: { isActive: true, applicationDeadline: { gte: new Date() } },
      include: { _count: { select: { applications: true } } },
      orderBy: { applicationDeadline: 'asc' }
    });
  }

  async createOpportunity(input: CreateOpportunityDto, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const opportunity = await tx.placementOpportunity.create({
        data: {
          ...input,
          applicationDeadline: new Date(input.applicationDeadline)
        }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'created',
        entity: 'PlacementOpportunity',
        entityId: opportunity.id
      });
      return opportunity;
    });
  }

  async applyToOpportunity(id: string, actor: AuthUser) {
    const studentId = actor.studentId;
    if (!studentId) throw new BadRequestException('A student profile is required to apply');
    const opportunity = await this.prisma.placementOpportunity.findFirst({
      where: { id, isActive: true, applicationDeadline: { gte: new Date() } },
      select: { id: true }
    });
    if (!opportunity) throw new NotFoundException('The opportunity is closed or was not found');

    return this.prisma.$transaction(async (tx) => {
      const application = await tx.placementApplication.create({
        data: { opportunityId: id, studentId }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'applied',
        entity: 'PlacementApplication',
        entityId: application.id
      });
      return application;
    });
  }

  listPlacementApplications(user: AuthUser) {
    return this.prisma.placementApplication.findMany({
      where: user.role === UserRole.STUDENT ? { studentId: user.studentId ?? '' } : undefined,
      include: {
        student: { select: { registerNo: true, firstName: true, lastName: true } },
        opportunity: { select: { title: true, employer: true, applicationDeadline: true } }
      },
      orderBy: { appliedAt: 'desc' }
    });
  }

  async updatePlacementApplication(id: string, input: UpdatePlacementApplicationDto, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const application = await tx.placementApplication.update({
        where: { id },
        data: { status: input.status }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: `placement-${input.status.toLowerCase()}`,
        entity: 'PlacementApplication',
        entityId: application.id
      });
      return application;
    });
  }

  listInvoices(user: AuthUser) {
    return this.prisma.invoice.findMany({
      where: user.role === UserRole.STUDENT ? { studentId: user.studentId ?? '' } : undefined,
      include: {
        student: { select: { id: true, registerNo: true, firstName: true, lastName: true } },
        payments: { orderBy: { paidAt: 'desc' } }
      },
      orderBy: { dueAt: 'asc' }
    });
  }

  async createInvoice(input: CreateInvoiceDto, actor: AuthUser) {
    const dueAt = new Date(input.dueAt);
    const status = dueAt < new Date() ? InvoiceStatus.OVERDUE : InvoiceStatus.DUE;
    return this.prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.create({
        data: {
          invoiceNo: `INV-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`,
          studentId: input.studentId,
          description: input.description,
          amount: new Prisma.Decimal(input.amount),
          dueAt,
          status
        }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'created',
        entity: 'Invoice',
        entityId: invoice.id
      });
      return invoice;
    });
  }

  async recordPayment(invoiceId: string, input: RecordPaymentDto, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: { id: invoiceId },
        include: { payments: true }
      });
      if (!invoice) throw new NotFoundException('Invoice was not found');
      if (invoice.status === InvoiceStatus.CANCELLED) {
        throw new ConflictException('Payments cannot be recorded for a cancelled invoice');
      }

      const paid = invoice.payments.reduce(
        (sum, payment) => sum.add(payment.amount),
        new Prisma.Decimal(0)
      );
      const remaining = invoice.amount.sub(paid);
      const amount = new Prisma.Decimal(input.amount);
      if (amount.greaterThan(remaining)) {
        throw new BadRequestException('Payment cannot exceed the remaining invoice balance');
      }
      const payment = await tx.payment.create({
        data: {
          invoiceId,
          amount,
          method: input.method,
          reference: input.reference
        }
      });
      const newBalance = remaining.sub(amount);
      await tx.invoice.update({
        where: { id: invoiceId },
        data: { status: newBalance.isZero() ? InvoiceStatus.PAID : InvoiceStatus.PARTIALLY_PAID }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'payment-recorded',
        entity: 'Invoice',
        entityId: invoice.id,
        details: { paymentId: payment.id, amount: input.amount }
      });
      return payment;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async createAlumniProfile(input: CreateAlumniDto, actor: AuthUser) {
    const studentId = actor.role === UserRole.STUDENT ? actor.studentId : input.studentId;
    if (!studentId) throw new BadRequestException('A student profile must be selected');
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true, status: true }
    });
    if (!student) throw new NotFoundException('Student was not found');
    if (student.status !== StudentStatus.GRADUATED) {
      throw new BadRequestException('Only graduated students can create an alumni profile');
    }

    return this.prisma.$transaction(async (tx) => {
      const profile = await tx.alumniProfile.create({
        data: {
          studentId,
          graduationYear: input.graduationYear,
          currentEmployer: input.currentEmployer,
          currentRole: input.currentRole,
          linkedInUrl: input.linkedInUrl
        },
        include: { student: { select: { registerNo: true, firstName: true, lastName: true } } }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'created',
        entity: 'AlumniProfile',
        entityId: profile.id
      });
      return profile;
    });
  }

  listAlumni(user: AuthUser) {
    return this.prisma.alumniProfile.findMany({
      where: user.role === UserRole.STUDENT ? { studentId: user.studentId ?? '' } : undefined,
      include: {
        student: {
          select: { id: true, registerNo: true, firstName: true, lastName: true, program: true }
        }
      },
      orderBy: { graduationYear: 'desc' }
    });
  }

  listNotifications(user: AuthUser) {
    return this.prisma.notification.findMany({
      where: { OR: [{ userId: null }, { userId: user.id }] },
      include: { reads: { where: { userId: user.id }, select: { readAt: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100
    }).then((notifications) =>
      notifications.map(({ reads, ...notification }) => ({
        ...notification,
        readAt: reads[0]?.readAt ?? null
      }))
    );
  }

  async createNotification(input: CreateNotificationDto, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const notification = await tx.notification.create({
        data: {
          userId: input.userId,
          title: input.title,
          body: input.body,
          category: input.category
        }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'created',
        entity: 'Notification',
        entityId: notification.id
      });
      return notification;
    });
  }

  async markNotificationRead(id: string, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const notification = await tx.notification.findFirst({
        where: { id, OR: [{ userId: null }, { userId: actor.id }] }
      });
      if (!notification) throw new NotFoundException('Notification was not found');
      const read = await tx.notificationRead.upsert({
        where: { notificationId_userId: { notificationId: id, userId: actor.id } },
        create: { notificationId: id, userId: actor.id },
        update: { readAt: new Date() }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'marked-read',
        entity: 'Notification',
        entityId: id
      });
      return read;
    });
  }

  async studentsCsv() {
    const students = await this.prisma.student.findMany({
      include: { program: { select: { code: true, name: true } } },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }]
    });
    return toCsv([
      ['Register number', 'First name', 'Last name', 'Email', 'Program', 'Status', 'Admission year'],
      ...students.map((student) => [
        student.registerNo,
        student.firstName,
        student.lastName,
        student.email,
        student.program.code,
        student.status,
        student.admissionYear
      ])
    ]);
  }

  async attendanceCsv() {
    const sessions = await this.prisma.attendanceSession.findMany({
      include: {
        courseSemesterSubject: { include: { subject: true } },
        records: { include: { student: true } }
      },
      orderBy: { sessionDate: 'desc' }
    });
    return toCsv([
      ['Date', 'Subject', 'Register number', 'Student', 'Attendance'],
      ...sessions.flatMap((session) =>
        session.records.map((record) => [
          session.sessionDate.toISOString().slice(0, 10),
          session.courseSemesterSubject.subject.name,
          record.student.registerNo,
          `${record.student.firstName} ${record.student.lastName}`,
          record.status
        ])
      )
    ]);
  }

  async resultsCsv() {
    const results = await this.prisma.studentSubjectResult.findMany({
      where: { state: 'PUBLISHED' },
      include: {
        student: true,
        courseSemesterSubject: { include: { subject: true, semester: true } }
      },
      orderBy: [{ student: { registerNo: 'asc' } }, { courseSemesterSubject: { subject: { name: 'asc' } } }]
    });
    return toCsv([
      ['Register number', 'Student', 'Subject', 'Semester', 'Marks', 'Maximum', 'Percentage', 'Grade', 'Passed'],
      ...results.map((result) => [
        result.student.registerNo,
        `${result.student.firstName} ${result.student.lastName}`,
        result.courseSemesterSubject.subject.name,
        result.courseSemesterSubject.semester.name,
        result.totalMarks.toFixed(2),
        result.maximumMarks.toFixed(2),
        result.percentage.toFixed(2),
        result.grade,
        result.passed ? 'Yes' : 'No'
      ])
    ]);
  }
}
