import { IsString } from 'class-validator';

export class CreateSubjectOfferingDto {
  @IsString()
  courseId!: string;

  @IsString()
  semesterId!: string;

  @IsString()
  subjectId!: string;
}
