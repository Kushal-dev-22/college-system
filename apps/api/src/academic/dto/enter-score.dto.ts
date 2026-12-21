import { IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class EnterScoreDto {
  @IsString()
  studentId!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  marks!: number;

  @IsOptional()
  @IsString()
  feedback?: string;
}
