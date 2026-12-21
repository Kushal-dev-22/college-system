import { BadRequestException } from '@nestjs/common';
import { calculateSubjectOutcome } from './result-calculation';

describe('calculateSubjectOutcome', () => {
  const policy = { passPercentage: 40, decimalPlaces: 2, roundingMode: 'HALF_UP' };
  const bands = [
    { minimumPercent: 0, maximumPercent: 49.99, grade: 'F' },
    { minimumPercent: 50, maximumPercent: 100, grade: 'P' }
  ];

  it('uses configurable assessment weights and grade policy', () => {
    const outcome = calculateSubjectOutcome(
      [
        { marks: 18, maxMarks: 20, weightPercent: 20, passMarks: 8 },
        { marks: 64, maxMarks: 80, weightPercent: 80, passMarks: 32 }
      ],
      policy,
      bands
    );

    expect(outcome).toEqual({
      totalMarks: 82,
      maximumMarks: 100,
      percentage: 82,
      grade: 'P',
      passed: true
    });
  });

  it('uses the policy pass threshold instead of a fixed cutoff', () => {
    const outcome = calculateSubjectOutcome(
      [{ marks: 45, maxMarks: 100, weightPercent: 100, passMarks: 0 }],
      { ...policy, passPercentage: 46 },
      bands
    );

    expect(outcome.passed).toBe(false);
  });

  it('rejects marks outside an assessment maximum', () => {
    expect(() =>
      calculateSubjectOutcome(
        [{ marks: 101, maxMarks: 100, weightPercent: 100, passMarks: 0 }],
        policy,
        bands
      )
    ).toThrow(BadRequestException);
  });
});
