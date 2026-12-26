export function calculateResult(internalMarks, externalMarks) {
  if (internalMarks === null || externalMarks === null || internalMarks === undefined || externalMarks === undefined) {
    return { score: null, grade: 'Pending', status: 'PENDING' };
  }
  const score = Number((Number(internalMarks) + Number(externalMarks)).toFixed(2));
  const grade = score >= 90 ? 'A+' : score >= 80 ? 'A' : score >= 70 ? 'B' : score >= 60 ? 'C' : score >= 50 ? 'D' : score >= 40 ? 'E' : 'F';
  return { score, grade, status: score >= 40 ? 'PASS' : 'BACKLOG' };
}

export function validateRecord({ internalMarks, externalMarks, attendancePresent, attendanceTotal }) {
  const input = [internalMarks, externalMarks, attendancePresent, attendanceTotal];
  if (input.some((value) => value === null || value === undefined || (typeof value !== 'number' && typeof value !== 'string') || String(value).trim() === '')) {
    return 'All marks and attendance values are required.';
  }
  const values = input.map(Number);
  if (!values.every(Number.isFinite)) return 'All marks and attendance values must be numbers.';
  if (values[0] < 0 || values[0] > 20) return 'Internal marks must be between 0 and 20.';
  if (values[1] < 0 || values[1] > 80) return 'External marks must be between 0 and 80.';
  if (!Number.isInteger(values[2]) || !Number.isInteger(values[3]) || values[2] < 0 || values[3] < 0 || values[2] > values[3]) {
    return 'Attendance must be whole numbers with attended classes no greater than total classes.';
  }
  return null;
}
