import { AssessmentType } from '@prisma/client';
import { IsDateString, IsEnum, IsNumber, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';

export class CreateAssessmentDto {
  @IsString()
  courseSemesterSubjectId!: string;

  @IsString()
  @MinLength(2)
  title!: string;

  @IsEnum(AssessmentType)
  type!: AssessmentType;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(100)
  weightPercent!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  maxMarks!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  passMarks!: number;

  @IsOptional()
  @IsDateString()
  dueAt?: string;
}
