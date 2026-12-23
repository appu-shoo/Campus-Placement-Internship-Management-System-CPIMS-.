USE campus_placement_db;

CREATE TABLE departments (
  department_id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(10) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL UNIQUE
);
CREATE TABLE users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('student','admin','company') NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE students (
  student_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  department_id INT NOT NULL,
  usn VARCHAR(20) NOT NULL UNIQUE,
  full_name VARCHAR(100) NOT NULL,
  phone VARCHAR(15),
  graduation_year SMALLINT NOT NULL,
  resume_path VARCHAR(255)
);
CREATE TABLE academic_records (
  record_id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  level ENUM('10TH','12TH','DIPLOMA','DEGREE') NOT NULL,
  institution VARCHAR(150) NOT NULL,
  year_of_passing SMALLINT,
  percentage DECIMAL(5,2),
  cgpa DECIMAL(4,2),
  active_backlogs TINYINT NOT NULL DEFAULT 0,
  historical_backlogs TINYINT NOT NULL DEFAULT 0,
  UNIQUE (student_id, level)
);
CREATE TABLE companies (
  company_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL UNIQUE,
  industry VARCHAR(80) NOT NULL,
  website VARCHAR(200),
  location VARCHAR(100),
  description TEXT,
  approval_status ENUM('Pending','Approved','Rejected') NOT NULL DEFAULT 'Pending',
  approved_by INT,
  approved_at DATETIME
);
CREATE TABLE job_postings (
  job_id INT AUTO_INCREMENT PRIMARY KEY,
  company_id INT NOT NULL,
  title VARCHAR(150) NOT NULL,
  job_type ENUM('Job','Internship') NOT NULL,
  description TEXT NOT NULL,
  location VARCHAR(100),
  compensation DECIMAL(12,2) NOT NULL COMMENT 'Job: annual CTC. Internship: monthly stipend (INR)',
  application_deadline DATETIME NOT NULL,
  status ENUM('Draft','Open','Closed') NOT NULL DEFAULT 'Draft',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE eligibility_criteria (
  job_id INT PRIMARY KEY,
  min_cgpa DECIMAL(4,2) NOT NULL DEFAULT 0,
  max_active_backlogs TINYINT NOT NULL DEFAULT 0,
  graduation_year SMALLINT NOT NULL
);
-- Junction table: one row per eligible department (keeps 1NF)
CREATE TABLE job_eligible_departments (
  job_id INT NOT NULL,
  department_id INT NOT NULL,
  PRIMARY KEY (job_id, department_id)
);
CREATE TABLE skills (
  skill_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(60) NOT NULL UNIQUE
);
CREATE TABLE student_skills (
  student_id INT NOT NULL,
  skill_id INT NOT NULL,
  PRIMARY KEY (student_id, skill_id)
);
CREATE TABLE job_required_skills (
  job_id INT NOT NULL,
  skill_id INT NOT NULL,
  PRIMARY KEY (job_id, skill_id)
);
CREATE TABLE applications (
  application_id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  job_id INT NOT NULL,
  status ENUM('Applied','Under Review','Shortlisted','Interview Scheduled',
              'Selected','Rejected','Withdrawn') NOT NULL DEFAULT 'Applied',
  rejection_reason VARCHAR(255),
  applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (student_id, job_id)
);
CREATE TABLE application_status_history (
  history_id INT AUTO_INCREMENT PRIMARY KEY,
  application_id INT NOT NULL,
  old_status VARCHAR(20),
  new_status VARCHAR(20) NOT NULL,
  changed_by INT,
  changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE interview_rounds (
  round_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE,
  sequence_no TINYINT NOT NULL UNIQUE
);
CREATE TABLE interview_schedules (
  schedule_id INT AUTO_INCREMENT PRIMARY KEY,
  application_id INT NOT NULL,
  round_id INT NOT NULL,
  scheduled_at DATETIME NOT NULL,
  mode ENUM('Online','Offline') NOT NULL,
  meeting_link VARCHAR(255),
  venue VARCHAR(150),
  status ENUM('Scheduled','Completed','Cancelled') NOT NULL DEFAULT 'Scheduled',
  UNIQUE (application_id, round_id)
);
CREATE TABLE interview_results (
  result_id INT AUTO_INCREMENT PRIMARY KEY,
  schedule_id INT NOT NULL UNIQUE,
  result ENUM('Pass','Fail','On Hold','Absent') NOT NULL,
  feedback TEXT,
  recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- Student, company and role are reached through application_id (3NF)
CREATE TABLE placement_offers (
  offer_id INT AUTO_INCREMENT PRIMARY KEY,
  application_id INT NOT NULL UNIQUE,
  amount DECIMAL(12,2) NOT NULL,
  offer_date DATE NOT NULL,
  response_deadline DATE NOT NULL,
  joining_date DATE,
  status ENUM('Pending','Accepted','Rejected','Expired') NOT NULL DEFAULT 'Pending'
);
CREATE TABLE notifications (
  notification_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  message VARCHAR(255) NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE admin_activity_logs (
  log_id INT AUTO_INCREMENT PRIMARY KEY,
  admin_user_id INT NOT NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(40) NOT NULL,
  entity_id INT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
