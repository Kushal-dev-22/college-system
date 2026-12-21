import { IsInt, IsOptional, IsString, Matches, Max, Min } from 'class-validator';

export class CreateTimetableSlotDto {
  @IsString()
  courseSemesterSubjectId!: string;

  @IsOptional()
  @IsString()
  facultyId?: string;

  @IsInt()
  @Min(0)
  @Max(6)
  weekday!: number;

  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
  startsAt!: string;

  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
  endsAt!: string;

  @IsOptional()
  @IsString()
  room?: string;
}
