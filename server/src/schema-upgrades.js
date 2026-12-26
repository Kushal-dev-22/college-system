const MIN_OFFERING_ID_LENGTH = 64;

function quoteIdentifier(identifier) {
  return `\`${identifier.replace(/`/g, '``')}\``;
}

function columnDefinition(column, length) {
  const charset = column.characterSet;
  const collation = column.collation;
  if (!/^[a-zA-Z0-9_]+$/.test(charset || '') || !/^[a-zA-Z0-9_]+$/.test(collation || '')) {
    throw new Error('Could not determine the existing character set for semester subject IDs.');
  }
  return `VARCHAR(${length}) CHARACTER SET ${charset} COLLATE ${collation} NOT NULL`;
}

export async function upgradeSemesterSubjectIds(connection) {
  const [columns] = await connection.query(
    `SELECT TABLE_NAME AS tableName, COLUMN_NAME AS columnName,
            CHARACTER_MAXIMUM_LENGTH AS maxLength, CHARACTER_SET_NAME AS characterSet,
            COLLATION_NAME AS collation
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA=DATABASE()
       AND ((TABLE_NAME='semester_subjects' AND COLUMN_NAME='id')
         OR (TABLE_NAME='enrollments' AND COLUMN_NAME='semester_subject_id'))`
  );
  const offeringId = columns.find((column) => column.tableName === 'semester_subjects' && column.columnName === 'id');
  const enrollmentOfferingId = columns.find((column) => column.tableName === 'enrollments' && column.columnName === 'semester_subject_id');
  if (!offeringId || !enrollmentOfferingId) {
    throw new Error('Required semester subject tables are missing; schema migration did not complete.');
  }

  const [foreignKeys] = await connection.query(
    `SELECT CONSTRAINT_NAME AS constraintName
     FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA=DATABASE()
       AND TABLE_NAME='enrollments'
       AND COLUMN_NAME='semester_subject_id'
       AND REFERENCED_TABLE_NAME='semester_subjects'
       AND REFERENCED_COLUMN_NAME='id'
     LIMIT 1`
  );
  let foreignKey = foreignKeys[0];
  const targetLength = Math.max(
    MIN_OFFERING_ID_LENGTH,
    Number(offeringId.maxLength),
    Number(enrollmentOfferingId.maxLength)
  );
  const needsWidening = Number(offeringId.maxLength) < targetLength
    || Number(enrollmentOfferingId.maxLength) < targetLength;

  if (needsWidening && foreignKey) {
    await connection.query(
      `ALTER TABLE enrollments DROP FOREIGN KEY ${quoteIdentifier(foreignKey.constraintName)}`
    );
    foreignKey = null;
  }

  if (Number(offeringId.maxLength) < targetLength) {
    await connection.query(
      `ALTER TABLE semester_subjects MODIFY COLUMN id ${columnDefinition(offeringId, targetLength)}`
    );
  }
  if (Number(enrollmentOfferingId.maxLength) < targetLength) {
    await connection.query(
      `ALTER TABLE enrollments MODIFY COLUMN semester_subject_id ${columnDefinition(offeringId, targetLength)}`
    );
  }

  if (!foreignKey) {
    await connection.query(
      `ALTER TABLE enrollments
       ADD CONSTRAINT fk_enrollments_curriculum
       FOREIGN KEY (semester_subject_id) REFERENCES semester_subjects(id)`
    );
  }
}
