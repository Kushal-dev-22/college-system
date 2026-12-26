export function createOfferingId(programId, branchId, semesterNumber, subjectNumber) {
  return `offering-${programId}-${branchId}-${semesterNumber}-${subjectNumber}`;
}
