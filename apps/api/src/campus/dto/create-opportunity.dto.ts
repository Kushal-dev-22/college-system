import { OpportunityType } from '@prisma/client';
import { IsDateString, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateOpportunityDto {
  @IsString()
  @MinLength(2)
  title!: string;

  @IsString()
  @MinLength(2)
  employer!: string;

  @IsString()
  location!: string;

  @IsEnum(OpportunityType)
  type!: OpportunityType;

  @IsString()
  @MinLength(10)
  description!: string;

  @IsDateString()
  applicationDeadline!: string;

  @IsOptional()
  @IsString()
  applicationUrl?: string;
}
