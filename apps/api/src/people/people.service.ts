import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AdmissionStatus, Prisma, StudentStatus } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AuthUser } from '../auth/auth.types';
import { writeAudit } from '../common/audit';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAdmissionDto } from './dto/create-admission.dto';
import { CreateFacultyDto } from './dto/create-faculty.dto';
import { CreateStudentDto } from './dto/create-student.dto';
import { UpdateAdmissionDto } from './dto/update-admission.dto';
import { UpdateStudentDto } from './dto/update-student.dto';

@Injectable()
export class PeopleService {
  constructor(private readonly prisma: PrismaService) {}

  listStudents(user: AuthUser) {
    return this.prisma.student.findMany({
      where: user.role === 'STUDENT' ? { id: user.studentId ?? '' } : undefined,
      include: { program: { select: { code: true, name: true } } },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }]
    });
  }

  async createStudent(input: CreateStudentDto, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const student = await tx.student.create({
        data: {
          ...input,
          email: input.email.trim().toLowerCase(),
          dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
          status: StudentStatus.ACTIVE
        },
        include: { program: { select: { code: true, name: true } } }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'created',
        entity: 'Student',
        entityId: student.id
      });
      return student;
    });
  }

  async updateStudent(id: string, input: UpdateStudentDto, actor: AuthUser) {
    const data: Prisma.StudentUpdateInput = {
      ...input,
      email: input.email?.trim().toLowerCase(),
      dateOfBirth:
        input.dateOfBirth === undefined
          ? undefined
          : input.dateOfBirth === null
            ? null
            : new Date(input.dateOfBirth)
    };
    return this.prisma.$transaction(async (tx) => {
      const student = await tx.student.update({
        where: { id },
        data,
        include: { program: { select: { code: true, name: true } } }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'updated',
        entity: 'Student',
        entityId: student.id
      });
      return student;
    });
  }

  async listAdmissions() {
    return this.prisma.admissionApplication.findMany({
      include: { program: { select: { code: true, name: true } } },
      orderBy: { submittedAt: 'desc' }
    });
  }

  async createAdmission(input: CreateAdmissionDto) {
    const applicationNo = `ADM-${randomUUID().slice(0, 8).toUpperCase()}`;
    return this.prisma.$transaction(async (tx) => {
      const application = await tx.admissionApplication.create({
        data: {
          applicationNo,
          firstName: input.firstName,
          lastName: input.lastName,
          email: input.email.trim().toLowerCase(),
          phone: input.phone,
          programId: input.programId
        }
      });
      await writeAudit(tx, {
        action: 'submitted',
        entity: 'AdmissionApplication',
        entityId: application.id
      });
      return application;
    });
  }

  async updateAdmission(id: string, input: UpdateAdmissionDto, actor: AuthUser) {
    if (input.status === AdmissionStatus.ENROLLED) {
      throw new BadRequestException('Use the enrollment action to create the student record');
    }
    return this.prisma.$transaction(async (tx) => {
      const application = await tx.admissionApplication.update({
        where: { id },
        data: {
          status: input.status,
          decisionAt:
            input.status === AdmissionStatus.OFFERED || input.status === AdmissionStatus.REJECTED
              ? new Date()
              : null
        },
        include: { program: { select: { code: true, name: true } } }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: `status:${input.status.toLowerCase()}`,
        entity: 'AdmissionApplication',
        entityId: application.id
      });
      return application;
    });
  }

  async enrollAdmission(id: string, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const application = await tx.admissionApplication.findUnique({
        where: { id },
        include: { program: true, convertedStudent: true }
      });
      if (!application) throw new NotFoundException('Admission application not found');
      if (application.convertedStudent) return application.convertedStudent;
      if (application.status !== AdmissionStatus.OFFERED) {
        throw new BadRequestException('Only applicants with an offer can be enrolled');
      }

      const student = await tx.student.create({
        data: {
          registerNo: `STU-${new Date().getFullYear()}-${randomUUID().slice(0, 6).toUpperCase()}`,
          firstName: application.firstName,
          lastName: application.lastName,
          email: application.email,
          phone: application.phone,
          admissionYear: new Date().getFullYear(),
          programId: application.programId,
          admissionApplicationId: application.id
        }
      });
      await tx.admissionApplication.update({
        where: { id },
        data: { status: AdmissionStatus.ENROLLED }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'enrolled',
        entity: 'AdmissionApplication',
        entityId: application.id,
        details: { studentId: student.id }
      });
      return student;
    });
  }

  listFaculty() {
    return this.prisma.faculty.findMany({ orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }] });
  }

  async createFaculty(input: CreateFacultyDto, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const faculty = await tx.faculty.create({
        data: {
          ...input,
          email: input.email.trim().toLowerCase()
        }
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: 'created',
        entity: 'Faculty',
        entityId: faculty.id
      });
      return faculty;
    });
  }
}
