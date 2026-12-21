import { IsDateString, IsNumber, IsString, Min, MinLength } from 'class-validator';

export class CreateInvoiceDto {
  @IsString()
  studentId!: string;

  @IsString()
  @MinLength(2)
  description!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @IsDateString()
  dueAt!: string;
}
