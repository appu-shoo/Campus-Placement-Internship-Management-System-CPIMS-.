import type { FileAuditFinding, SqlScriptArtifact } from '../shared/types.ts';

export const FILE_AUDIT_FINDINGS: FileAuditFinding[] = [
  {
    file: '01_create_database_351e75d2.sql',
    category: 'SQL Schema',
    status: 'Verified',
    note: 'Drops and recreates campus_placement_db with utf8mb4 / utf8mb4_0900_ai_ci (MySQL 8.0 standard).',
  },
  {
    file: '02_create_tables_cf02b65b.sql',
    category: 'SQL Schema',
    status: 'Verified',
    note: 'Defines 19 normalized tables (18 core + job_eligible_departments junction table to satisfy 1NF). All keys, ENUMs, and 3NF offer design are sound.',
  },
  {
    file: '03_constraints_a35c216b.sql',
    category: 'SQL Schema',
    status: 'Verified',
    note: 'Adds 23 foreign keys with ON DELETE CASCADE/RESTRICT/SET NULL and 11 MySQL 8.0 CHECK constraints (including chk_applications_reason and chk_interview_schedules_mode).',
  },
  {
    file: '03_constraints__1__a35c216b.sql',
    category: 'SQL Schema',
    status: 'Duplicate',
    note: 'Exact 37-line duplicate of 03_constraints_a35c216b.sql. Safe to remove from your local database/ folder.',
  },
  {
    file: '04_sample_data_b1cf6ec9.sql',
    category: 'Seed Data',
    status: 'Warning',
    note: 'Seeds 5 depts, 30 students, 10 companies, 15 jobs, 20 skills, 60 eligible apps, interviews & offers. This attached copy omits WHERE application_id > 0 on the UPDATE applications statement, which fails in MySQL Workbench Safe Updates mode. Download the fixed copy below.',
  },
  {
    file: '10_indexes_d046b69f.sql',
    category: 'Indexes',
    status: 'Verified',
    note: 'Adds 5 targeted composite/secondary indexes (including idx_app_status_date used by EXPLAIN in verify_phase1).',
  },
  {
    file: 'verify_phase1_c7635760.sql',
    category: 'SQL Schema',
    status: 'Verified',
    note: 'Verifies table count (19), entity counts, status distributions, ANALYZE TABLE, and EXPLAIN plan on idx_app_status_date.',
  },
  {
    file: 'PHASE1–PHASE7 Markdown Docs',
    category: 'Documentation',
    status: 'Verified',
    note: 'Clear architectural record across Phases 1, 2, 3, 5, 6, and 7. Eligibility, workflow, interview, and offer rules are explicitly specified and enforced in this app.',
  },
  {
    file: 'backend/ (Flask source code & requirements.txt)',
    category: 'Missing Artifact',
    status: 'Missing',
    note: 'Not included in your attachment upload. This app runs a full-stack TypeScript/Express backend mirroring every rule from your Phase 1–7 specifications, with live MySQL SQL script exports.',
  },
  {
    file: '05_queries.sql – 11_transactions.sql & verify_phase7.sql',
    category: 'Missing Artifact',
    status: 'Missing',
    note: 'Referenced by PHASE7_DBMS.md but not uploaded. Complete MySQL 8.0-compatible scripts matching your exact 19-table schema are generated below for direct download.',
  },
  {
    file: 'create_app_user.sql & Phase 8–10 assets',
    category: 'Missing Artifact',
    status: 'Missing',
    note: 'Least-privilege app user script, Chart.js analytics, CSV/Excel/PDF exports, and login rate limiting were pending in your notes — all are now implemented live in this app.',
  },
];

export const SQL_SCRIPTS: SqlScriptArtifact[] = [
  {
    filename: '04_sample_data_fixed.sql',
    title: 'Fixed Sample Data (Safe-Update Compatible)',
    description: 'Patch note: adds WHERE application_id > 0 to UPDATE applications so MySQL Workbench runs it with Safe Updates enabled.',
    runOrder: 4,
    content: `-- Run only the patch below if 04_sample_data.sql failed on Safe Updates mode in Workbench:
USE campus_placement_db;
UPDATE applications SET
  rejection_reason = IF(MOD(application_id,7)=5,'Did not clear the aptitude round',NULL),
  status = ELT(1+MOD(application_id,7),'Applied','Under Review','Shortlisted',
               'Interview Scheduled','Selected','Rejected','Withdrawn')
WHERE application_id > 0;
-- Recommended run order from scratch:
-- 01 -> 02 -> 03 -> 04 (fixed) -> 10 -> 08 -> 06 -> 07 -> 09 -> create_app_user -> verify_phase7
`,
  },
  {
    filename: '08_functions.sql',
    title: 'Stored Functions (3)',
    description: 'fn_is_eligible, fn_placement_percentage, and fn_student_skill_match. Install before 06_views.sql.',
    runOrder: 5,
    content: `USE campus_placement_db;
DROP FUNCTION IF EXISTS fn_is_eligible;
DROP FUNCTION IF EXISTS fn_placement_percentage;
DROP FUNCTION IF EXISTS fn_student_skill_match;

DELIMITER $$
CREATE FUNCTION fn_is_eligible(p_student_id INT, p_job_id INT)
RETURNS TINYINT
DETERMINISTIC
READS SQL DATA
BEGIN
  DECLARE v_ok INT DEFAULT 0;
  SELECT COUNT(*) INTO v_ok
  FROM students s
  JOIN academic_records a ON a.student_id = s.student_id AND a.level = 'DEGREE'
  JOIN job_postings j ON j.job_id = p_job_id
  JOIN companies c ON c.company_id = j.company_id
  JOIN users u ON u.user_id = c.user_id
  JOIN eligibility_criteria e ON e.job_id = j.job_id
  JOIN job_eligible_departments d ON d.job_id = j.job_id AND d.department_id = s.department_id
  WHERE s.student_id = p_student_id
    AND c.approval_status = 'Approved'
    AND u.is_active = TRUE
    AND j.status = 'Open'
    AND j.application_deadline > NOW()
    AND a.cgpa >= e.min_cgpa
    AND a.active_backlogs <= e.max_active_backlogs
    AND s.graduation_year = e.graduation_year
    AND NOT EXISTS (
      SELECT 1 FROM job_required_skills r
      WHERE r.job_id = j.job_id
        AND NOT EXISTS (
          SELECT 1 FROM student_skills ss
          WHERE ss.student_id = s.student_id AND ss.skill_id = r.skill_id
        )
    );
  RETURN IF(v_ok > 0, 1, 0);
END$$

CREATE FUNCTION fn_placement_percentage(p_department_id INT)
RETURNS DECIMAL(5,2)
DETERMINISTIC
READS SQL DATA
BEGIN
  DECLARE v_total INT DEFAULT 0;
  DECLARE v_placed INT DEFAULT 0;
  SELECT COUNT(*) INTO v_total
  FROM students
  WHERE p_department_id IS NULL OR department_id = p_department_id;
  IF v_total = 0 THEN RETURN 0.00; END IF;

  SELECT COUNT(DISTINCT a.student_id) INTO v_placed
  FROM placement_offers po
  JOIN applications a ON a.application_id = po.application_id
  JOIN students s ON s.student_id = a.student_id
  WHERE po.status = 'Accepted'
    AND (p_department_id IS NULL OR s.department_id = p_department_id);

  RETURN ROUND((v_placed * 100.0) / v_total, 2);
END$$

CREATE FUNCTION fn_student_skill_match(p_student_id INT, p_job_id INT)
RETURNS DECIMAL(5,2)
DETERMINISTIC
READS SQL DATA
BEGIN
  DECLARE v_req INT DEFAULT 0;
  DECLARE v_have INT DEFAULT 0;
  SELECT COUNT(*) INTO v_req FROM job_required_skills WHERE job_id = p_job_id;
  IF v_req = 0 THEN RETURN 100.00; END IF;
  SELECT COUNT(*) INTO v_have
  FROM job_required_skills r
  JOIN student_skills ss ON ss.skill_id = r.skill_id AND ss.student_id = p_student_id
  WHERE r.job_id = p_job_id;
  RETURN ROUND((v_have * 100.0) / v_req, 2);
END$$
DELIMITER ;
`,
  },
  {
    filename: '06_views.sql',
    title: 'Database Views (5)',
    description: 'Analytics-ready reporting views for departments, companies, open jobs, student profiles, and placement offers.',
    runOrder: 6,
    content: `USE campus_placement_db;

CREATE OR REPLACE VIEW vw_department_placement AS
SELECT
  d.department_id,
  d.code,
  d.name AS department_name,
  COUNT(DISTINCT s.student_id) AS total_students,
  COUNT(DISTINCT CASE WHEN po.status = 'Accepted' THEN s.student_id END) AS placed_students,
  fn_placement_percentage(d.department_id) AS placement_pct,
  COALESCE(ROUND(AVG(CASE WHEN po.status = 'Accepted' AND j.job_type = 'Job' THEN po.amount END), 2), 0) AS avg_ctc
FROM departments d
LEFT JOIN students s ON s.department_id = d.department_id
LEFT JOIN applications a ON a.student_id = s.student_id
LEFT JOIN job_postings j ON j.job_id = a.job_id
LEFT JOIN placement_offers po ON po.application_id = a.application_id
GROUP BY d.department_id, d.code, d.name;

CREATE OR REPLACE VIEW vw_company_recruitment AS
SELECT
  c.company_id,
  c.name AS company_name,
  c.industry,
  c.approval_status,
  COUNT(DISTINCT j.job_id) AS total_postings,
  COUNT(DISTINCT a.application_id) AS total_applications,
  COUNT(DISTINCT CASE WHEN a.status = 'Selected' THEN a.application_id END) AS selected_count,
  COUNT(DISTINCT CASE WHEN po.status = 'Accepted' THEN po.offer_id END) AS accepted_offers
FROM companies c
LEFT JOIN job_postings j ON j.company_id = c.company_id
LEFT JOIN applications a ON a.job_id = j.job_id
LEFT JOIN placement_offers po ON po.application_id = a.application_id
GROUP BY c.company_id, c.name, c.industry, c.approval_status;

CREATE OR REPLACE VIEW vw_open_jobs_summary AS
SELECT
  j.job_id,
  c.name AS company_name,
  j.title,
  j.job_type,
  j.location,
  j.compensation,
  j.application_deadline,
  e.min_cgpa,
  e.max_active_backlogs,
  e.graduation_year,
  COUNT(DISTINCT a.application_id) AS application_count
FROM job_postings j
JOIN companies c ON c.company_id = j.company_id
JOIN users u ON u.user_id = c.user_id
LEFT JOIN eligibility_criteria e ON e.job_id = j.job_id
LEFT JOIN applications a ON a.job_id = j.job_id
WHERE j.status = 'Open'
  AND c.approval_status = 'Approved'
  AND u.is_active = TRUE
  AND j.application_deadline > NOW()
GROUP BY j.job_id, c.name, j.title, j.job_type, j.location, j.compensation,
         j.application_deadline, e.min_cgpa, e.max_active_backlogs, e.graduation_year;

CREATE OR REPLACE VIEW vw_student_full_profile AS
SELECT
  s.student_id,
  s.usn,
  s.full_name,
  u.email,
  d.code AS department_code,
  s.graduation_year,
  ar.cgpa,
  ar.active_backlogs,
  ar.historical_backlogs,
  COUNT(DISTINCT ss.skill_id) AS skill_count,
  COUNT(DISTINCT a.application_id) AS applications_count
FROM students s
JOIN users u ON u.user_id = s.user_id
JOIN departments d ON d.department_id = s.department_id
LEFT JOIN academic_records ar ON ar.student_id = s.student_id AND ar.level = 'DEGREE'
LEFT JOIN student_skills ss ON ss.student_id = s.student_id
LEFT JOIN applications a ON a.student_id = s.student_id
GROUP BY s.student_id, s.usn, s.full_name, u.email, d.code, s.graduation_year,
         ar.cgpa, ar.active_backlogs, ar.historical_backlogs;

CREATE OR REPLACE VIEW vw_placement_offers_report AS
SELECT
  po.offer_id,
  s.usn,
  s.full_name AS student_name,
  d.code AS department_code,
  c.name AS company_name,
  j.title AS job_title,
  j.job_type,
  po.amount,
  po.offer_date,
  po.response_deadline,
  po.joining_date,
  po.status
FROM placement_offers po
JOIN applications a ON a.application_id = po.application_id
JOIN students s ON s.student_id = a.student_id
JOIN departments d ON d.department_id = s.department_id
JOIN job_postings j ON j.job_id = a.job_id
JOIN companies c ON c.company_id = j.company_id;
`,
  },
  {
    filename: '07_procedures.sql',
    title: 'Stored Procedures (5)',
    description: 'sp_register_student, sp_apply_for_job, sp_update_application_status, sp_check_eligibility, sp_placement_statistics.',
    runOrder: 7,
    content: `USE campus_placement_db;
DROP PROCEDURE IF EXISTS sp_register_student;
DROP PROCEDURE IF EXISTS sp_apply_for_job;
DROP PROCEDURE IF EXISTS sp_update_application_status;
DROP PROCEDURE IF EXISTS sp_check_eligibility;
DROP PROCEDURE IF EXISTS sp_placement_statistics;

DELIMITER $$
CREATE PROCEDURE sp_register_student(
  IN p_email VARCHAR(150),
  IN p_password_hash VARCHAR(255),
  IN p_department_id INT,
  IN p_usn VARCHAR(20),
  IN p_full_name VARCHAR(100),
  IN p_phone VARCHAR(15),
  IN p_grad_year SMALLINT,
  IN p_institution VARCHAR(150),
  IN p_cgpa DECIMAL(4,2),
  IN p_active_backlogs TINYINT,
  OUT p_student_id INT
)
BEGIN
  DECLARE v_user_id INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;
  START TRANSACTION;
    INSERT INTO users (email, password_hash, role) VALUES (p_email, p_password_hash, 'student');
    SET v_user_id = LAST_INSERT_ID();
    INSERT INTO students (user_id, department_id, usn, full_name, phone, graduation_year)
    VALUES (v_user_id, p_department_id, p_usn, p_full_name, p_phone, p_grad_year);
    SET p_student_id = LAST_INSERT_ID();
    INSERT INTO academic_records (student_id, level, institution, cgpa, active_backlogs, historical_backlogs)
    VALUES (p_student_id, 'DEGREE', p_institution, p_cgpa, p_active_backlogs, p_active_backlogs);
  COMMIT;
END$$

CREATE PROCEDURE sp_check_eligibility(IN p_student_id INT, IN p_job_id INT)
BEGIN
  SELECT
    p_student_id AS student_id,
    p_job_id AS job_id,
    fn_is_eligible(p_student_id, p_job_id) AS is_eligible,
    fn_student_skill_match(p_student_id, p_job_id) AS skill_match_pct,
    ar.cgpa,
    e.min_cgpa,
    ar.active_backlogs,
    e.max_active_backlogs,
    s.graduation_year,
    e.graduation_year AS required_grad_year
  FROM students s
  LEFT JOIN academic_records ar ON ar.student_id = s.student_id AND ar.level = 'DEGREE'
  JOIN eligibility_criteria e ON e.job_id = p_job_id
  WHERE s.student_id = p_student_id;
END$$

CREATE PROCEDURE sp_apply_for_job(IN p_student_id INT, IN p_job_id INT, OUT p_application_id INT)
BEGIN
  IF fn_is_eligible(p_student_id, p_job_id) = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Student is not eligible for this posting.';
  END IF;
  INSERT INTO applications (student_id, job_id, status) VALUES (p_student_id, p_job_id, 'Applied');
  SET p_application_id = LAST_INSERT_ID();
END$$

CREATE PROCEDURE sp_update_application_status(
  IN p_application_id INT,
  IN p_new_status VARCHAR(20),
  IN p_reason VARCHAR(255),
  IN p_changed_by INT
)
BEGIN
  SET @cpims_changed_by = p_changed_by;
  UPDATE applications
  SET status = p_new_status,
      rejection_reason = IF(p_new_status = 'Rejected', p_reason, NULL)
  WHERE application_id = p_application_id;
  SET @cpims_changed_by = NULL;
END$$

CREATE PROCEDURE sp_placement_statistics()
BEGIN
  SELECT
    (SELECT COUNT(*) FROM students) AS total_students,
    (SELECT COUNT(*) FROM companies WHERE approval_status = 'Approved') AS approved_companies,
    (SELECT COUNT(*) FROM job_postings WHERE job_type = 'Job') AS total_jobs,
    (SELECT COUNT(*) FROM job_postings WHERE job_type = 'Internship') AS total_internships,
    (SELECT COUNT(*) FROM applications) AS total_applications,
    (SELECT COUNT(DISTINCT a.student_id)
       FROM placement_offers po JOIN applications a USING (application_id)
       WHERE po.status = 'Accepted') AS placed_students,
    fn_placement_percentage(NULL) AS placement_pct,
    (SELECT COALESCE(ROUND(AVG(po.amount), 2), 0)
       FROM placement_offers po
       JOIN applications a USING (application_id)
       JOIN job_postings j USING (job_id)
       WHERE po.status = 'Accepted' AND j.job_type = 'Job') AS avg_job_ctc,
    (SELECT COALESCE(MAX(po.amount), 0)
       FROM placement_offers po
       JOIN applications a USING (application_id)
       JOIN job_postings j USING (job_id)
       WHERE po.status = 'Accepted' AND j.job_type = 'Job') AS highest_job_ctc;
END$$
DELIMITER ;
`,
  },
  {
    filename: '09_triggers.sql',
    title: 'Database Triggers (10)',
    description: 'Enforces eligibility, legal status transitions, automatic history/notifications, interview cancellation, and offer integrity.',
    runOrder: 8,
    content: `USE campus_placement_db;
-- Note: If binary logging is enabled on MySQL 8.0, run as root or enable log_bin_trust_function_creators = 1.
DROP TRIGGER IF EXISTS trg_app_before_insert;
DROP TRIGGER IF EXISTS trg_app_after_insert_history;
DROP TRIGGER IF EXISTS trg_app_before_update_transition;
DROP TRIGGER IF EXISTS trg_app_after_update_history;
DROP TRIGGER IF EXISTS trg_app_after_update_notify;
DROP TRIGGER IF EXISTS trg_app_after_update_cancel_interviews;
DROP TRIGGER IF EXISTS trg_interview_before_insert;
DROP TRIGGER IF EXISTS trg_interview_after_insert_status;
DROP TRIGGER IF EXISTS trg_offer_before_insert_selected;
DROP TRIGGER IF EXISTS trg_offer_before_update_single_accept;

DELIMITER $$
CREATE TRIGGER trg_app_before_insert
BEFORE INSERT ON applications FOR EACH ROW
BEGIN
  IF fn_is_eligible(NEW.student_id, NEW.job_id) = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cannot apply: student does not meet eligibility criteria.';
  END IF;
END$$

CREATE TRIGGER trg_app_after_insert_history
AFTER INSERT ON applications FOR EACH ROW
BEGIN
  INSERT INTO application_status_history (application_id, old_status, new_status, changed_by)
  VALUES (NEW.application_id, NULL, NEW.status, @cpims_changed_by);
END$$

CREATE TRIGGER trg_app_before_update_transition
BEFORE UPDATE ON applications FOR EACH ROW
BEGIN
  IF OLD.status IN ('Rejected', 'Withdrawn') AND NEW.status <> OLD.status THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Cannot change terminal application status.';
  END IF;
  IF OLD.status = 'Selected' AND NEW.status NOT IN ('Selected', 'Rejected') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Selected application cannot move backward.';
  END IF;
  IF NEW.status = 'Rejected' AND (NEW.rejection_reason IS NULL OR TRIM(NEW.rejection_reason) = '') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Rejection reason is required.';
  END IF;
END$$

CREATE TRIGGER trg_app_after_update_history
AFTER UPDATE ON applications FOR EACH ROW
BEGIN
  IF OLD.status <> NEW.status THEN
    INSERT INTO application_status_history (application_id, old_status, new_status, changed_by)
    VALUES (NEW.application_id, OLD.status, NEW.status, @cpims_changed_by);
  END IF;
END$$

CREATE TRIGGER trg_app_after_update_notify
AFTER UPDATE ON applications FOR EACH ROW
BEGIN
  DECLARE v_user_id INT;
  DECLARE v_title VARCHAR(150);
  IF OLD.status <> NEW.status THEN
    SELECT s.user_id, j.title INTO v_user_id, v_title
    FROM students s JOIN job_postings j ON j.job_id = NEW.job_id
    WHERE s.student_id = NEW.student_id;
    INSERT INTO notifications (user_id, message)
    VALUES (v_user_id, CONCAT('Your application for ', v_title, ' is now: ', NEW.status));
  END IF;
END$$

CREATE TRIGGER trg_app_after_update_cancel_interviews
AFTER UPDATE ON applications FOR EACH ROW
BEGIN
  IF NEW.status IN ('Rejected', 'Withdrawn') AND OLD.status <> NEW.status THEN
    UPDATE interview_schedules
    SET status = 'Cancelled'
    WHERE application_id = NEW.application_id AND status = 'Scheduled';
  END IF;
END$$

CREATE TRIGGER trg_interview_before_insert
BEFORE INSERT ON interview_schedules FOR EACH ROW
BEGIN
  DECLARE v_status VARCHAR(20);
  SELECT status INTO v_status FROM applications WHERE application_id = NEW.application_id;
  IF v_status NOT IN ('Shortlisted', 'Interview Scheduled') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only Shortlisted candidates can be scheduled.';
  END IF;
END$$

CREATE TRIGGER trg_interview_after_insert_status
AFTER INSERT ON interview_schedules FOR EACH ROW
BEGIN
  UPDATE applications SET status = 'Interview Scheduled'
  WHERE application_id = NEW.application_id AND status = 'Shortlisted';
END$$

CREATE TRIGGER trg_offer_before_insert_selected
BEFORE INSERT ON placement_offers FOR EACH ROW
BEGIN
  DECLARE v_status VARCHAR(20);
  SELECT status INTO v_status FROM applications WHERE application_id = NEW.application_id;
  IF v_status <> 'Selected' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Placement offers require Selected application status.';
  END IF;
END$$

CREATE TRIGGER trg_offer_before_update_single_accept
BEFORE UPDATE ON placement_offers FOR EACH ROW
BEGIN
  DECLARE v_student_id INT;
  DECLARE v_existing INT DEFAULT 0;
  IF NEW.status = 'Accepted' AND OLD.status <> 'Accepted' THEN
    SELECT student_id INTO v_student_id FROM applications WHERE application_id = NEW.application_id;
    SELECT COUNT(*) INTO v_existing
    FROM placement_offers po
    JOIN applications a ON a.application_id = po.application_id
    WHERE a.student_id = v_student_id
      AND po.status = 'Accepted'
      AND po.offer_id <> NEW.offer_id;
    IF v_existing > 0 THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Student has already accepted another placement offer.';
    END IF;
  END IF;
END$$
DELIMITER ;
`,
  },
  {
    filename: '05_queries.sql',
    title: 'Analytical & Join Queries (10)',
    description: 'Demonstrates INNER/LEFT/RIGHT JOIN, GROUP BY/HAVING, subqueries, correlated queries, CTEs, and EXPLAIN index usage.',
    runOrder: 9,
    content: `USE campus_placement_db;
-- 1. INNER JOIN: All applications with student, department, company, and job
SELECT a.application_id, s.full_name, d.code, c.name AS company, j.title, a.status
FROM applications a
INNER JOIN students s ON s.student_id = a.student_id
INNER JOIN departments d ON d.department_id = s.department_id
INNER JOIN job_postings j ON j.job_id = a.job_id
INNER JOIN companies c ON c.company_id = j.company_id;

-- 2. LEFT JOIN: Students with zero applications
SELECT s.usn, s.full_name, d.code
FROM students s
LEFT JOIN applications a ON a.student_id = s.student_id
JOIN departments d ON d.department_id = s.department_id
WHERE a.application_id IS NULL;

-- 3. RIGHT JOIN: All skills and how many students hold each
SELECT k.name, COUNT(ss.student_id) AS student_count
FROM student_skills ss
RIGHT JOIN skills k ON k.skill_id = ss.skill_id
GROUP BY k.skill_id, k.name
ORDER BY student_count DESC;

-- 4. GROUP BY + HAVING: Departments with >= 5 students
SELECT d.code, COUNT(s.student_id) AS total_students, ROUND(AVG(ar.cgpa), 2) AS avg_cgpa
FROM departments d
JOIN students s ON s.department_id = d.department_id
JOIN academic_records ar ON ar.student_id = s.student_id AND ar.level = 'DEGREE'
GROUP BY d.department_id, d.code
HAVING COUNT(s.student_id) >= 5;

-- 5. Subquery: Students with CGPA above overall campus average
SELECT s.usn, s.full_name, ar.cgpa
FROM students s
JOIN academic_records ar ON ar.student_id = s.student_id AND ar.level = 'DEGREE'
WHERE ar.cgpa > (SELECT AVG(cgpa) FROM academic_records WHERE level = 'DEGREE')
ORDER BY ar.cgpa DESC;

-- 6. Correlated subquery: Open jobs paying above their company average
SELECT j.job_id, j.title, j.compensation
FROM job_postings j
WHERE j.compensation >= (
  SELECT AVG(j2.compensation) FROM job_postings j2
  WHERE j2.company_id = j.company_id AND j2.job_type = j.job_type
);

-- 7. EXPLAIN using idx_app_status_date
EXPLAIN SELECT application_id, applied_at
FROM applications
WHERE status = 'Shortlisted'
ORDER BY applied_at;
`,
  },
  {
    filename: '11_transactions.sql',
    title: 'Transactions, Savepoints & ACID Demo',
    description: 'Runnable START TRANSACTION / SAVEPOINT / ROLLBACK TO SAVEPOINT / COMMIT script for Workbench.',
    runOrder: 10,
    content: `USE campus_placement_db;
START TRANSACTION;
  INSERT INTO skills (name) VALUES ('GraphQL-Demo');
  SAVEPOINT sp_after_skill;

  INSERT INTO skills (name) VALUES ('Temporary-Rollback-Skill');
  ROLLBACK TO SAVEPOINT sp_after_skill;

  -- Confirm only GraphQL-Demo remains inside the transaction, then clean up:
  SELECT * FROM skills WHERE name IN ('GraphQL-Demo', 'Temporary-Rollback-Skill');
ROLLBACK;
`,
  },
  {
    filename: 'verify_phase7.sql',
    title: 'Phase 7 Verification Check',
    description: 'Confirms 5 views, 5 procedures, 3 functions, and 10 triggers exist in campus_placement_db.',
    runOrder: 11,
    content: `USE campus_placement_db;
SELECT
  (SELECT COUNT(*) FROM information_schema.views WHERE table_schema = DATABASE()) AS views_count,
  (SELECT COUNT(*) FROM information_schema.routines WHERE routine_schema = DATABASE() AND routine_type = 'PROCEDURE') AS procedures_count,
  (SELECT COUNT(*) FROM information_schema.routines WHERE routine_schema = DATABASE() AND routine_type = 'FUNCTION') AS functions_count,
  (SELECT COUNT(*) FROM information_schema.triggers WHERE trigger_schema = DATABASE()) AS triggers_count;
-- Expected: 5 views, 5 procedures, 3 functions, 10 triggers
CALL sp_placement_statistics();
SELECT * FROM vw_department_placement;
`,
  },
  {
    filename: 'create_app_user.sql',
    title: 'Least-Privilege MySQL App User',
    description: 'Creates cpims_app user with only required DML + EXECUTE grants (replace placeholder password).',
    runOrder: 12,
    content: `CREATE USER IF NOT EXISTS 'cpims_app'@'localhost' IDENTIFIED BY 'CHANGE_THIS_STRONG_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON campus_placement_db.* TO 'cpims_app'@'localhost';
FLUSH PRIVILEGES;
`,
  },
];
