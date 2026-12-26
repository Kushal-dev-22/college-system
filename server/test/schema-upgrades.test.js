import test from 'node:test';
import assert from 'node:assert/strict';
import { upgradeSemesterSubjectIds } from '../src/schema-upgrades.js';

function createSchemaConnection({ offeringLength = 36, enrollmentLength = 36, hasForeignKey = true } = {}) {
  const state = { offeringLength, enrollmentLength, hasForeignKey, statements: [] };
  return {
    state,
    async query(sql) {
      state.statements.push(sql);
      if (sql.includes('information_schema.COLUMNS')) {
        return [[
          { tableName: 'semester_subjects', columnName: 'id', maxLength: state.offeringLength, characterSet: 'utf8mb4', collation: 'utf8mb4_unicode_ci' },
          { tableName: 'enrollments', columnName: 'semester_subject_id', maxLength: state.enrollmentLength, characterSet: 'utf8mb4', collation: 'utf8mb4_unicode_ci' }
        ]];
      }
      if (sql.includes('information_schema.KEY_COLUMN_USAGE')) {
        return [state.hasForeignKey ? [{ constraintName: 'fk_enrollments_curriculum' }] : []];
      }
      if (sql.includes('DROP FOREIGN KEY')) state.hasForeignKey = false;
      if (sql.includes('MODIFY COLUMN id')) state.offeringLength = 64;
      if (sql.includes('MODIFY COLUMN semester_subject_id')) state.enrollmentLength = 64;
      if (sql.includes('ADD CONSTRAINT fk_enrollments_curriculum')) state.hasForeignKey = true;
      return [{ affectedRows: 0 }];
    }
  };
}

test('widens both sides of the curriculum FK and restores it on an existing schema', async () => {
  const connection = createSchemaConnection();
  await upgradeSemesterSubjectIds(connection);
  assert.equal(connection.state.offeringLength, 64);
  assert.equal(connection.state.enrollmentLength, 64);
  assert.equal(connection.state.hasForeignKey, true);
  assert.ok(connection.state.statements.some((sql) => sql.includes('DROP FOREIGN KEY')));
  assert.ok(connection.state.statements.some((sql) => sql.includes('ADD CONSTRAINT fk_enrollments_curriculum')));
});

test('repairs a partially applied upgrade and restores a missing FK', async () => {
  const connection = createSchemaConnection({ offeringLength: 64, enrollmentLength: 36, hasForeignKey: false });
  await upgradeSemesterSubjectIds(connection);
  assert.equal(connection.state.offeringLength, 64);
  assert.equal(connection.state.enrollmentLength, 64);
  assert.equal(connection.state.hasForeignKey, true);
});

test('reruns safely without altering an already-upgraded schema', async () => {
  const connection = createSchemaConnection();
  await upgradeSemesterSubjectIds(connection);
  const firstRunAlters = connection.state.statements.filter((sql) => sql.startsWith('ALTER TABLE'));
  assert.equal(firstRunAlters.length, 4);
  const resizeStatements = firstRunAlters.filter((sql) => sql.includes('MODIFY COLUMN'));
  assert.equal(resizeStatements.length, 2);
  assert.ok(resizeStatements.every((sql) => sql.includes('VARCHAR(64)')));
  await upgradeSemesterSubjectIds(connection);
  const allAlters = connection.state.statements.filter((sql) => sql.startsWith('ALTER TABLE'));
  assert.equal(allAlters.length, firstRunAlters.length);
  assert.equal(connection.state.hasForeignKey, true);
});
