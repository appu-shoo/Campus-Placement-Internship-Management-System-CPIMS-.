# CPIMS Phase 1: Database

## ER diagram
```mermaid
erDiagram
  users ||--o| students : "has profile"
  users ||--o| companies : "has profile"
  departments ||--o{ students : contains
  students ||--o{ academic_records : has
  students ||--o{ student_skills : has
  skills ||--o{ student_skills : in
  companies ||--o{ job_postings : posts
  job_postings ||--o| eligibility_criteria : requires
  job_postings ||--o{ job_eligible_departments : allows
  departments ||--o{ job_eligible_departments : in
  job_postings ||--o{ job_required_skills : needs
  skills ||--o{ job_required_skills : in
  students ||--o{ applications : submits
  job_postings ||--o{ applications : receives
  applications ||--o{ application_status_history : logs
  applications ||--o{ interview_schedules : has
  interview_rounds ||--o{ interview_schedules : defines
  interview_schedules ||--o| interview_results : produces
  applications ||--o| placement_offers : generates
  users ||--o{ notifications : receives
  users ||--o{ admin_activity_logs : performs
```

## Relational schema (PK in bold)
- departments(**department_id**, code, name)
- users(**user_id**, email, password_hash, role, is_active, created_at)
- students(**student_id**, user_id→users, department_id→departments, usn, full_name, phone, graduation_year, resume_path)
- academic_records(**record_id**, student_id→students, level, institution, year_of_passing, percentage, cgpa, active_backlogs, historical_backlogs)
- companies(**company_id**, user_id→users, name, industry, website, location, description, approval_status, approved_by→users, approved_at)
- job_postings(**job_id**, company_id→companies, title, job_type, description, location, compensation, application_deadline, status, created_at)
- eligibility_criteria(**job_id**→job_postings, min_cgpa, max_active_backlogs, graduation_year)
- job_eligible_departments(**job_id**→job_postings, **department_id**→departments)
- skills(**skill_id**, name)
- student_skills(**student_id**→students, **skill_id**→skills)
- job_required_skills(**job_id**→job_postings, **skill_id**→skills)
- applications(**application_id**, student_id→students, job_id→job_postings, status, rejection_reason, applied_at, updated_at)
- application_status_history(**history_id**, application_id→applications, old_status, new_status, changed_by→users, changed_at)
- interview_rounds(**round_id**, name, sequence_no)
- interview_schedules(**schedule_id**, application_id→applications, round_id→interview_rounds, scheduled_at, mode, meeting_link, venue, status)
- interview_results(**result_id**, schedule_id→interview_schedules, result, feedback, recorded_at)
- placement_offers(**offer_id**, application_id→applications, amount, offer_date, response_deadline, joining_date, status)
- notifications(**notification_id**, user_id→users, message, is_read, created_at)
- admin_activity_logs(**log_id**, admin_user_id→users, action, entity_type, entity_id, created_at)

## Relationships
- One-to-one (optional): user–student, user–company, job–criteria, schedule–result, application–offer.
- Many-to-many: students–skills, jobs–skills, jobs–departments, students–jobs (through applications).
- One-to-many: all the others in the diagram.

## Normalization
- **1NF:** atomic columns; skills and eligible departments use junction tables.
- **2NF:** junction tables have no non-key attributes, so no partial dependencies.
- **3NF:** offers store only `application_id`; student, job and company are derived by joins.
- `job_eligible_departments` is a 19th table added to your list of 18, so departments are never comma-separated.

## Rules left for triggers and backend (Phases 3–7)
A CHECK constraint cannot look at other rows or tables, so these are **not yet enforced by the database**:
offers only for Selected applications, one accepted offer per student, user role matching its profile,
eligibility at apply time, and automatic status history.

## Run in MySQL Workbench (Windows 11)
1. Install MySQL Server 8.0 and Workbench, then open your local connection.
2. **File > Open SQL Script**, then run each file with the lightning button (Ctrl+Shift+Enter), in this order:
   `01`, `02`, `03`, `04`, `10`, then `verify_phase1`.
3. Expected: 19 tables; 5 departments, 30 students, 10 companies, 15 jobs, 20 skills, 60 applications,
   53 interviews, 9 offers. The last `EXPLAIN` should show key `idx_app_status_date`.

Script `01` **erases** any existing `campus_placement_db`. To start over, run all files again from `01`.

Common errors: *Table already exists* or *Duplicate entry* means a script ran twice (restart from `01`).
*Access denied* means wrong MySQL credentials. *Can't connect* means the MySQL80 Windows service is stopped.

## Demo logins (used from Phase 3)
`admin@demo.example`, `student01`–`student30@demo.example`, `company01`–`company10@demo.example`.
Password: `Demo@123`. company10 is pending approval.

## Project record
- Done: Phase 1 (scripts 01–04, 10, verification).
- Pending: scripts 05–09 and 11 (queries, views, procedures, functions, triggers, transactions) in Phase 7.
- Conventions: database `campus_placement_db`; roles `student/admin/company`; Werkzeug pbkdf2:sha256 hashes;
  job compensation is annual INR, internship is monthly.
- Planned dependencies: Flask, mysql-connector-python, python-dotenv, Werkzeug, pandas, openpyxl, reportlab.
