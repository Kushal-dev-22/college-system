import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  MinLength
} from 'class-validator';

export class RecordDto {
  @Transform(({ value }) => value === '' ? undefined : Number(value))
  @IsNumber()
  @Min(0)
  @Max(20)
  internalMarks!: number;

  @Transform(({ value }) => value === '' ? undefined : Number(value))
  @IsNumber()
  @Min(0)
  @Max(80)
  externalMarks!: number;

  @Transform(({ value }) => value === '' ? undefined : Number(value))
  @IsInt()
  @Min(0)
  attendancePresent!: number;

  @Transform(({ value }) => value === '' ? undefined : Number(value))
  @IsInt()
  @Min(0)
  attendanceTotal!: number;
}

export class CreateCourseDto {
  @IsString()
  @IsNotEmpty()
  branchId!: string;

  @IsString()
  @IsNotEmpty()
  semesterId!: string;

  @IsString()
  @IsNotEmpty()
  code!: string;

  @IsString()
  @IsNotEmpty()
  subject!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(6)
  credits!: number;
}

export class CreateStudentDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  username!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsString()
  @IsNotEmpty()
  rollNumber!: string;

  @IsString()
  @IsNotEmpty()
  programId!: string;

  @IsString()
  @IsNotEmpty()
  branchId!: string;

  @IsString()
  @IsNotEmpty()
  semesterId!: string;
}

export class CreatePlacementDto {
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsString()
  @IsNotEmpty()
  company!: string;

  @IsString()
  @IsNotEmpty()
  location!: string;

  @IsString()
  @IsNotEmpty()
  type!: string;

  @IsString()
  @IsNotEmpty()
  description!: string;

  @Transform(({ value }) => value === '' ? undefined : value)
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  deadline?: string;
}
