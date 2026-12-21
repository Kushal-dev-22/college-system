import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNumber,
  IsString,
  Max,
  Min,
  MinLength,
  ValidateNested
} from 'class-validator';

export class GradeBandDto {
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(100)
  minimumPercent!: number;

  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(100)
  maximumPercent!: number;

  @IsString()
  @MinLength(1)
  grade!: string;
}

export class ResultPolicyDto {
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(100)
  passPercentage!: number;

  @IsInt()
  @Min(0)
  @Max(4)
  decimalPlaces!: number;

  @IsString()
  roundingMode!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => GradeBandDto)
  gradeBands!: GradeBandDto[];
}
