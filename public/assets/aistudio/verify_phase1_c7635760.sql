USE campus_placement_db;
SELECT COUNT(*) AS tables_created FROM information_schema.tables WHERE table_schema=DATABASE();
SELECT (SELECT COUNT(*) FROM departments) depts, (SELECT COUNT(*) FROM students) students,
 (SELECT COUNT(*) FROM companies) companies, (SELECT COUNT(*) FROM job_postings) jobs,
 (SELECT COUNT(*) FROM skills) skills, (SELECT COUNT(*) FROM applications) applications,
 (SELECT COUNT(*) FROM interview_schedules) interviews, (SELECT COUNT(*) FROM placement_offers) offers;
SELECT status, COUNT(*) FROM applications GROUP BY status;
SELECT status, COUNT(*) FROM placement_offers GROUP BY status;
ANALYZE TABLE applications;
EXPLAIN SELECT application_id, applied_at FROM applications WHERE status='Shortlisted' ORDER BY applied_at;
