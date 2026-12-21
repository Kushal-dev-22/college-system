import { IsDateString, IsEmail, IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator';

export class CreateStudentDto {
  @IsString()
  @MinLength(2)
  registerNo!: string;

  @IsString()
  @MinLength(1)
  firstName!: string;

  @IsString()
  @MinLength(1)
  lastName!: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsInt()
  @Min(1900)
  admissionYear!: number;

  @IsString()
  programId!: string;

  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;
}
