USE campus_placement_db;
-- usn, email, company name: already indexed by UNIQUE.
-- department_id and other foreign keys: InnoDB indexes them automatically.
CREATE INDEX idx_job_title ON job_postings(title);
CREATE INDEX idx_job_status_deadline ON job_postings(status, application_deadline);
CREATE INDEX idx_app_status_date ON applications(status, applied_at);
CREATE INDEX idx_student_name ON students(full_name);
CREATE INDEX idx_notif_user_read ON notifications(user_id, is_read);
