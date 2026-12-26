CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(36) PRIMARY KEY,
  username VARCHAR(191) NOT NULL UNIQUE,
  display_name VARCHAR(191) NOT NULL,
  password_hash VARCHAR(100) NOT NULL,
  role ENUM('MANAGEMENT', 'STUDENT') NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS programs (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  duration_years TINYINT UNSIGNED NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS branches (
  id VARCHAR(36) PRIMARY KEY,
  program_id VARCHAR(36) NOT NULL,
  name VARCHAR(120) NOT NULL,
  UNIQUE KEY uq_branch_program_name (program_id, name),
  CONSTRAINT fk_branches_program FOREIGN KEY (program_id) REFERENCES programs(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS semesters (
  id VARCHAR(36) PRIMARY KEY,
  program_id VARCHAR(36) NOT NULL,
  semester_number TINYINT UNSIGNED NOT NULL,
  UNIQUE KEY uq_semester_program_number (program_id, semester_number),
  CONSTRAINT fk_semesters_program FOREIGN KEY (program_id) REFERENCES programs(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS subjects (
  id VARCHAR(36) PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(191) NOT NULL,
  credits TINYINT UNSIGNED NOT NULL DEFAULT 3
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS semester_subjects (
  id VARCHAR(64) PRIMARY KEY,
  branch_id VARCHAR(36) NOT NULL,
  semester_id VARCHAR(36) NOT NULL,
  subject_id VARCHAR(36) NOT NULL,
  UNIQUE KEY uq_curriculum_entry (branch_id, semester_id, subject_id),
  CONSTRAINT fk_curriculum_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
  CONSTRAINT fk_curriculum_semester FOREIGN KEY (semester_id) REFERENCES semesters(id),
  CONSTRAINT fk_curriculum_subject FOREIGN KEY (subject_id) REFERENCES subjects(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS students (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL UNIQUE,
  roll_number VARCHAR(40) NOT NULL UNIQUE,
  program_id VARCHAR(36) NOT NULL,
  branch_id VARCHAR(36) NOT NULL,
  current_semester_id VARCHAR(36) NOT NULL,
  enrolled_on DATE NOT NULL,
  CONSTRAINT fk_students_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_students_program FOREIGN KEY (program_id) REFERENCES programs(id),
  CONSTRAINT fk_students_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
  CONSTRAINT fk_students_semester FOREIGN KEY (current_semester_id) REFERENCES semesters(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS enrollments (
  id VARCHAR(36) PRIMARY KEY,
  student_id VARCHAR(36) NOT NULL,
  semester_subject_id VARCHAR(64) NOT NULL,
  attempt_number TINYINT UNSIGNED NOT NULL DEFAULT 1,
  attempt_semester_id VARCHAR(36) NULL,
  internal_marks DECIMAL(5,2) NULL,
  external_marks DECIMAL(5,2) NULL,
  attendance_present SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  attendance_total SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_student_curriculum_attempt (student_id, semester_subject_id, attempt_number),
  CONSTRAINT fk_enrollments_student FOREIGN KEY (student_id) REFERENCES students(id),
  CONSTRAINT fk_enrollments_curriculum FOREIGN KEY (semester_subject_id) REFERENCES semester_subjects(id),
  CONSTRAINT fk_enrollments_attempt_semester FOREIGN KEY (attempt_semester_id) REFERENCES semesters(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS placements (
  id VARCHAR(36) PRIMARY KEY,
  title VARCHAR(191) NOT NULL,
  company VARCHAR(191) NOT NULL,
  location VARCHAR(191) NOT NULL,
  opportunity_type VARCHAR(80) NOT NULL,
  description TEXT NOT NULL,
  deadline DATE NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
