-- Fictitious demo data. Every demo password is Demo@123
USE campus_placement_db;
START TRANSACTION;
SET @h = 'pbkdf2:sha256:1000000$UmUl5ArUrOiRt6Js$b7793ac64d4e6b44bdf6a22f3ebe2017149e11007a55bd32e27e2270d252c8f4';

INSERT INTO departments VALUES (1,'CSE','Computer Science'),(2,'ISE','Information Science'),
(3,'ECE','Electronics'),(4,'ME','Mechanical'),(5,'CIVIL','Civil');

INSERT INTO users (user_id,email,password_hash,role) VALUES (1,'admin@demo.example',@h,'admin');
INSERT INTO users (user_id,email,password_hash,role)
WITH RECURSIVE n AS (SELECT 1 i UNION ALL SELECT i+1 FROM n WHERE i<30)
SELECT i+1, CONCAT('student',LPAD(i,2,'0'),'@demo.example'), @h, 'student' FROM n;
INSERT INTO users (user_id,email,password_hash,role)
WITH RECURSIVE n AS (SELECT 1 i UNION ALL SELECT i+1 FROM n WHERE i<10)
SELECT i+31, CONCAT('company',LPAD(i,2,'0'),'@demo.example'), @h, 'company' FROM n;

INSERT INTO students (student_id,user_id,department_id,usn,full_name,graduation_year)
WITH RECURSIVE n AS (SELECT 1 i UNION ALL SELECT i+1 FROM n WHERE i<30)
SELECT i, i+1, d.department_id, CONCAT('DEMO23',d.code,LPAD(i,3,'0')),
  CONCAT(ELT(1+MOD(i-1,10),'Aarav','Diya','Kiran','Meera','Rohan','Sana','Vikram','Nisha','Arjun','Priya'),
         ' Demo', LPAD(i,2,'0')),
  IF(i<=24,2027,2028)
FROM n JOIN departments d ON d.department_id = 1+MOD(i-1,5);

INSERT INTO academic_records (student_id,level,institution,year_of_passing,percentage)
SELECT student_id,'10TH','Demo High School',graduation_year-6, 65+MOD(student_id*7,30) FROM students;
INSERT INTO academic_records (student_id,level,institution,year_of_passing,percentage)
SELECT student_id,'12TH','Demo PU College',graduation_year-4, 60+MOD(student_id*11,35) FROM students;
INSERT INTO academic_records (student_id,level,institution,year_of_passing,cgpa,active_backlogs,historical_backlogs)
SELECT student_id,'DEGREE','Demo Engineering College',NULL, 6+MOD(student_id*7,35)/10,
  IF(MOD(student_id,9)=0,1,0), IF(MOD(student_id,6)=0 OR MOD(student_id,9)=0,1,0) FROM students;

INSERT INTO skills (name) VALUES ('Python'),('SQL'),('Java'),('C'),('C++'),('JavaScript'),('HTML'),('CSS'),
('Flask'),('React'),('MySQL'),('Git'),('Linux'),('Data Structures'),('Machine Learning'),
('AWS'),('AutoCAD'),('MATLAB'),('Embedded Systems'),('Communication');
INSERT INTO student_skills SELECT s.student_id,k.skill_id FROM students s JOIN skills k
  ON MOD(s.student_id+k.skill_id,4)=0;
INSERT IGNORE INTO student_skills SELECT s.student_id,k.skill_id FROM students s JOIN skills k
  ON k.skill_id IN (1,2) AND MOD(s.student_id,2)=1;

INSERT INTO companies (company_id,user_id,name,industry,location,approval_status,approved_by,approved_at)
WITH RECURSIVE n AS (SELECT 1 i UNION ALL SELECT i+1 FROM n WHERE i<10)
SELECT i, i+31,
  ELT(i,'Demo Nimbus Tech','Demo Orbit Labs','Demo Kaveri Systems','Demo Vertex Analytics','Demo BluePeak Software',
        'Demo Circuitry Works','Demo Cedar Infra','Demo Quanta Cloud','Demo Lotus Digital','Demo Newleaf Startup'),
  ELT(i,'Software','Research','IT Services','Analytics','Software','Electronics','Construction','Cloud','Marketing Tech','Software'),
  'Bengaluru', IF(i=10,'Pending','Approved'), IF(i=10,NULL,1), IF(i=10,NULL,NOW())
FROM n;

INSERT INTO job_postings (job_id,company_id,title,job_type,description,location,compensation,application_deadline,status,created_at)
WITH RECURSIVE n AS (SELECT 1 i UNION ALL SELECT i+1 FROM n WHERE i<15)
SELECT i, 1+MOD(i-1,9),
  ELT(i,'Software Developer Intern','Software Engineer','Data Analyst','Backend Developer','QA Engineer',
        'Embedded Intern','Graduate Engineer Trainee','Cloud Associate','Web Developer Intern','Database Engineer',
        'ML Intern','Support Engineer','Systems Analyst','DevOps Intern','Associate Consultant'),
  IF(i IN (1,6,9,11,14),'Internship','Job'), 'Demo opening for testing.', 'Bengaluru',
  IF(i IN (1,6,9,11,14), 15000+i*1000, 400000+i*50000),
  IF(i>=13, NOW()-INTERVAL 10 DAY, NOW()+INTERVAL 45 DAY), IF(i>=13,'Closed','Open'), NOW()-INTERVAL 180 DAY
FROM n;
INSERT INTO eligibility_criteria
SELECT job_id, IF(job_id=1,7.5,6+MOD(job_id,4)*0.5), IF(MOD(job_id,5)=0,1,0), 2027 FROM job_postings;
INSERT INTO job_eligible_departments SELECT j.job_id,d.department_id FROM job_postings j JOIN departments d
  ON (j.job_id=1 AND d.department_id=1) OR (j.job_id>1 AND (MOD(j.job_id,3)=0 OR d.department_id<=3));
INSERT INTO job_required_skills SELECT job_id, IF(MOD(job_id,2)=1,1,2) FROM job_postings;
INSERT INTO job_required_skills VALUES (1,2);

-- Applications are drawn only from pairs that meet every criterion
INSERT INTO applications (student_id,job_id,applied_at)
SELECT s.student_id, j.job_id, NOW()-INTERVAL (20+MOD(s.student_id*13+j.job_id*7,140)) DAY
FROM students s
JOIN academic_records a ON a.student_id=s.student_id AND a.level='DEGREE'
JOIN job_postings j
JOIN eligibility_criteria e ON e.job_id=j.job_id
JOIN job_eligible_departments d ON d.job_id=j.job_id AND d.department_id=s.department_id
WHERE a.cgpa>=e.min_cgpa AND a.active_backlogs<=e.max_active_backlogs
  AND s.graduation_year=e.graduation_year
  AND NOT EXISTS (SELECT 1 FROM job_required_skills r WHERE r.job_id=j.job_id AND NOT EXISTS
      (SELECT 1 FROM student_skills ss WHERE ss.student_id=s.student_id AND ss.skill_id=r.skill_id))
ORDER BY MD5(CONCAT(s.student_id,'-',j.job_id)) LIMIT 60;

UPDATE applications SET
  rejection_reason = IF(MOD(application_id,7)=5,'Did not clear the aptitude round',NULL),
  status = ELT(1+MOD(application_id,7),'Applied','Under Review','Shortlisted',
               'Interview Scheduled','Selected','Rejected','Withdrawn');

INSERT INTO application_status_history (application_id,new_status,changed_at)
SELECT application_id,'Applied',applied_at FROM applications;
INSERT INTO application_status_history (application_id,old_status,new_status,changed_by,changed_at)
SELECT application_id,'Applied',status,1,applied_at+INTERVAL 5 DAY FROM applications WHERE status<>'Applied';

INSERT INTO interview_rounds (name,sequence_no) VALUES ('Aptitude Round',1),('Technical Round 1',2),
('Technical Round 2',3),('HR Round',4),('Final Interview',5);
INSERT INTO interview_schedules (application_id,round_id,scheduled_at,mode,venue,status)
SELECT application_id,1,applied_at+INTERVAL 7 DAY,'Offline','Demo Seminar Hall','Completed'
FROM applications WHERE status IN ('Interview Scheduled','Selected','Rejected');
INSERT INTO interview_schedules (application_id,round_id,scheduled_at,mode,meeting_link,status)
SELECT application_id,r.round_id,applied_at+INTERVAL (8+r.round_id) DAY,'Online','https://meet.example/demo','Completed'
FROM applications JOIN interview_rounds r ON r.round_id IN (2,4) WHERE status='Selected';
INSERT INTO interview_schedules (application_id,round_id,scheduled_at,mode,meeting_link)
SELECT application_id,2,NOW()+INTERVAL 7 DAY,'Online','https://meet.example/demo'
FROM applications WHERE status='Interview Scheduled';
INSERT INTO interview_results (schedule_id,result,feedback)
SELECT i.schedule_id, IF(a.status='Rejected','Fail','Pass'), 'Demo feedback'
FROM interview_schedules i JOIN applications a USING (application_id) WHERE i.status='Completed';

-- One offer per Selected application; at most one Accepted per student
INSERT INTO placement_offers (application_id,amount,offer_date,response_deadline,joining_date,status)
WITH x AS (SELECT a.application_id, j.compensation, ROW_NUMBER() OVER (PARTITION BY a.student_id ORDER BY a.application_id) rn
  FROM applications a JOIN job_postings j USING (job_id) WHERE a.status='Selected'),
y AS (SELECT *, IF(rn>1,'Rejected',ELT(1+MOD(application_id DIV 7,4),'Accepted','Pending','Accepted','Expired')) st FROM x)
SELECT application_id, compensation, CURDATE()-INTERVAL 10 DAY,
  IF(st='Expired',CURDATE()-INTERVAL 1 DAY,CURDATE()+INTERVAL 14 DAY),
  IF(st='Accepted',CURDATE()+INTERVAL 180 DAY,NULL), st FROM y;

INSERT INTO notifications (user_id,message)
SELECT s.user_id, CONCAT('Your application for ',j.title,' is now: ',a.status)
FROM applications a JOIN students s USING (student_id) JOIN job_postings j USING (job_id);
INSERT INTO admin_activity_logs (admin_user_id,action,entity_type,entity_id)
SELECT 1,'Approved company','company',company_id FROM companies WHERE approval_status='Approved';
COMMIT;
