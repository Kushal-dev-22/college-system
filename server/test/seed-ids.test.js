import test from 'node:test';
import assert from 'node:assert/strict';
import { createOfferingId } from '../src/seed-ids.js';

test('all seeded curriculum offering IDs fit the widened primary-key columns', () => {
  const programs = [
    { id: 'program-btech', branches: ['branch-cse', 'branch-ece'], semesters: 8 },
    { id: 'program-mtech', branches: ['branch-ai'], semesters: 4 },
    { id: 'program-bba', branches: ['branch-business'], semesters: 6 }
  ];
  let longest = 0;
  for (const program of programs) {
    for (const branch of program.branches) {
      for (let semester = 1; semester <= program.semesters; semester += 1) {
        for (let subject = 1; subject <= 4; subject += 1) {
          longest = Math.max(longest, createOfferingId(program.id, branch, semester, subject).length);
        }
      }
    }
  }
  assert.equal(longest, 40);
  assert.ok(longest <= 64);
});
