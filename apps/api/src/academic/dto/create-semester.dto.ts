import { IsInt, IsString, Min, MinLength } from 'class-validator';

export class CreateSemesterDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsInt()
  @Min(1)
  number!: number;

  @IsString()
  @MinLength(4)
  academicYear!: string;

  @IsString()
  programId!: string;
}
