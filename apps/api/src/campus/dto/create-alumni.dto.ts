import { IsInt, IsOptional, IsString, IsUrl, Min, Max } from 'class-validator';

export class CreateAlumniDto {
  @IsOptional()
  @IsString()
  studentId?: string;

  @IsInt()
  @Min(1900)
  @Max(2200)
  graduationYear!: number;

  @IsOptional()
  @IsString()
  currentEmployer?: string;

  @IsOptional()
  @IsString()
  currentRole?: string;

  @IsOptional()
  @IsUrl()
  linkedInUrl?: string;
}
