import { Injectable } from '@nestjs/common';
import { InvoiceStatus, Prisma } from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(user: AuthUser) {
    const now = new Date();
    const [
      students,
      activeStudents,
      admissions,
      opportunities,
      presentOrLateCount,
      recordedCount,
      publishedResults,
      programs,
      upcomingOpportunities
    ] = await Promise.all([
      this.prisma.student.count({ where: user.role === 'STUDENT' ? { id: user.studentId ?? '' } : {} }),
      this.prisma.student.count({
        where: { status: 'ACTIVE', ...(user.role === 'STUDENT' ? { id: user.studentId ?? '' } : {}) }
      }),
      this.prisma.admissionApplication.count({
        where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } }
      }),
      this.prisma.placementOpportunity.count({
        where: { isActive: true, applicationDeadline: { gte: now } }
      }),
      this.prisma.attendanceRecord.count({
        where: {
          status: { in: ['PRESENT', 'LATE'] },
          ...(user.role === 'STUDENT' ? { studentId: user.studentId ?? '' } : {})
        }
      }),
      this.prisma.attendanceRecord.count({
        where: {
          status: { in: ['PRESENT', 'ABSENT', 'LATE'] },
          ...(user.role === 'STUDENT' ? { studentId: user.studentId ?? '' } : {})
        }
      }),
      this.prisma.studentSubjectResult.count({
        where: {
          state: 'PUBLISHED',
          ...(user.role === 'STUDENT' ? { studentId: user.studentId ?? '' } : {})
        }
      }),
      this.prisma.program.findMany({
        select: { id: true, name: true, code: true, _count: { select: { students: true } } },
        orderBy: { name: 'asc' }
      }),
      this.prisma.placementOpportunity.findMany({
        where: { isActive: true, applicationDeadline: { gte: now } },
        select: { id: true, title: true, employer: true, type: true, applicationDeadline: true },
        orderBy: { applicationDeadline: 'asc' },
        take: 4
      })
    ]);

    let outstanding: { count: number; amount: string } | null = null;
    if (user.role === 'ADMIN' || user.role === 'FINANCE') {
      const invoiceWhere = {
        status: { in: [InvoiceStatus.DUE, InvoiceStatus.OVERDUE, InvoiceStatus.PARTIALLY_PAID] }
      };
      const invoices = await this.prisma.invoice.findMany({
        where: invoiceWhere,
        select: { amount: true, payments: { select: { amount: true } } }
      });
      const amount = invoices.reduce((total, invoice) => {
        const paid = invoice.payments.reduce(
          (sum, payment) => sum.add(payment.amount),
          new Prisma.Decimal(0)
        );
        const remaining = invoice.amount.sub(paid);
        return total.add(remaining.greaterThan(0) ? remaining : new Prisma.Decimal(0));
      }, new Prisma.Decimal(0));
      outstanding = { count: invoices.length, amount: amount.toFixed(2) };
    }

    return {
      students,
      activeStudents,
      pendingAdmissions: admissions,
      openOpportunities: opportunities,
      attendanceRate:
        recordedCount === 0
          ? null
          : Math.round((presentOrLateCount / recordedCount) * 100),
      publishedResults,
      outstanding,
      programs: programs.map((program) => ({
        id: program.id,
        name: program.name,
        code: program.code,
        students: program._count.students
      })),
      upcomingOpportunities
    };
  }
}
