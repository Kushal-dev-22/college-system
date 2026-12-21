import { IsEnum } from 'class-validator';
import { AdmissionStatus } from '@prisma/client';

export class UpdateAdmissionDto {
  @IsEnum(AdmissionStatus)
  status!: AdmissionStatus;
}
