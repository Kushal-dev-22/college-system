import { IsOptional, IsString } from 'class-validator';

export class RegisterSubjectDto {
  @IsString()
  courseSemesterSubjectId!: string;

  @IsOptional()
  @IsString()
  studentId?: string;
}
