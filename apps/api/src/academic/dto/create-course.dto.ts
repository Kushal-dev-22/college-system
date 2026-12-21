import { IsInt, IsString, Min, MinLength } from 'class-validator';

export class CreateCourseDto {
  @IsString()
  @MinLength(2)
  code!: string;

  @IsString()
  @MinLength(2)
  name!: string;

  @IsInt()
  @Min(1)
  credits!: number;

  @IsString()
  programId!: string;
}
