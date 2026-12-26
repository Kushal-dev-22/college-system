import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateResult, validateRecord } from '../src/academic.js';

test('calculates weighted 20 + 80 marks and grade thresholds', () => {
  assert.deepEqual(calculateResult(18, 72), { score: 90, grade: 'A+', status: 'PASS' });
  assert.deepEqual(calculateResult(10, 29), { score: 39, grade: 'F', status: 'BACKLOG' });
  assert.equal(calculateResult(12, 28).grade, 'E');
});

test('keeps incomplete results pending', () => {
  assert.deepEqual(calculateResult(15, null), { score: null, grade: 'Pending', status: 'PENDING' });
});

test('validates marks and attendance bounds', () => {
  assert.equal(validateRecord({ internalMarks: 20, externalMarks: 80, attendancePresent: 8, attendanceTotal: 10 }), null);
  assert.match(validateRecord({ internalMarks: 21, externalMarks: 50, attendancePresent: 8, attendanceTotal: 10 }), /Internal marks/);
  assert.match(validateRecord({ internalMarks: 10, externalMarks: 50, attendancePresent: 11, attendanceTotal: 10 }), /Attendance/);
  assert.match(validateRecord({ internalMarks: null, externalMarks: 50, attendancePresent: 8, attendanceTotal: 10 }), /required/);
});
