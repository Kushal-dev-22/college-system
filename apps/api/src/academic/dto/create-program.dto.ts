import { IsInt, IsString, Min, MinLength } from 'class-validator';

export class CreateProgramDto {
  @IsString()
  @MinLength(2)
  code!: string;

  @IsString()
  @MinLength(2)
  name!: string;

  @IsString()
  @MinLength(2)
  department!: string;

  @IsInt()
  @Min(1)
  durationYears!: number;
}
