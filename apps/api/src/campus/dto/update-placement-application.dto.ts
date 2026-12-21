import { PlacementApplicationStatus } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class UpdatePlacementApplicationDto {
  @IsEnum(PlacementApplicationStatus)
  status!: PlacementApplicationStatus;
}
