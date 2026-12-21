import { BadRequestException } from '@nestjs/common';

export interface AssessmentMark {
  marks: number;
  maxMarks: number;
  weightPercent: number;
  passMarks: number;
}

export interface ResultPolicyValues {
  passPercentage: number;
  decimalPlaces: number;
  roundingMode: string;
}

export interface GradeBandValues {
  minimumPercent: number;
  maximumPercent: number;
  grade: string;
}

export interface SubjectOutcome {
  totalMarks: number;
  maximumMarks: number;
  percentage: number;
  grade: string | null;
  passed: boolean;
}

function roundValue(value: number, decimalPlaces: number, mode: string): number {
  const factor = 10 ** decimalPlaces;
  const scaled = value * factor;
  switch (mode) {
    case 'HALF_UP':
      return Math.round(scaled + Number.EPSILON) / factor;
    case 'FLOOR':
      return Math.floor(scaled) / factor;
    case 'CEIL':
      return Math.ceil(scaled) / factor;
    case 'TRUNC':
      return Math.trunc(scaled) / factor;
    default:
      throw new BadRequestException(`Unsupported rounding mode: ${mode}`);
  }
}

export function calculateSubjectOutcome(
  assessments: AssessmentMark[],
  policy: ResultPolicyValues,
  gradeBands: GradeBandValues[]
): SubjectOutcome {
  if (assessments.length === 0) {
    throw new BadRequestException('At least one assessment is required to calculate a result');
  }
  if (policy.decimalPlaces < 0 || policy.decimalPlaces > 4) {
    throw new BadRequestException('Result policy decimal places must be between 0 and 4');
  }
  if (policy.passPercentage < 0 || policy.passPercentage > 100) {
    throw new BadRequestException('Result policy pass percentage must be between 0 and 100');
  }

  const maximumMarks = assessments.reduce((sum, item) => sum + item.weightPercent, 0);
  if (maximumMarks <= 0) {
    throw new BadRequestException('Assessment weights must add up to a positive value');
  }

  const weightedMarks = assessments.reduce((sum, item) => {
    if (item.maxMarks <= 0 || item.marks < 0 || item.marks > item.maxMarks) {
      throw new BadRequestException('Assessment marks must be between zero and the assessment maximum');
    }
    if (item.weightPercent < 0) {
      throw new BadRequestException('Assessment weights cannot be negative');
    }
    return sum + (item.marks / item.maxMarks) * item.weightPercent;
  }, 0);
  const percentage = roundValue((weightedMarks / maximumMarks) * 100, policy.decimalPlaces, policy.roundingMode);
  const band = gradeBands.find(
    (item) => percentage >= item.minimumPercent && percentage <= item.maximumPercent
  );

  return {
    totalMarks: roundValue(weightedMarks, policy.decimalPlaces, policy.roundingMode),
    maximumMarks: roundValue(maximumMarks, policy.decimalPlaces, policy.roundingMode),
    percentage,
    grade: band?.grade ?? null,
    passed:
      percentage >= policy.passPercentage &&
      assessments.every((item) => item.marks >= item.passMarks)
  };
}
