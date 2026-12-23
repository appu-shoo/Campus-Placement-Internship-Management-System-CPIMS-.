import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  AcademicRecord,
  AdminActivityLog,
  AnalyticsSummary,
  Application,
  ApplicationStatus,
  ApplicationStatusHistory,
  Company,
  Department,
  EligibilityCriteria,
  EligibilityResult,
  EnrichedInterview,
  EnrichedJob,
  EnrichedOffer,
  InterviewResult,
  InterviewRound,
  InterviewSchedule,
  JobEligibleDepartment,
  JobPosting,
  JobRequiredSkill,
  Notification,
  PlacementOffer,
  Skill,
  SqlTraceItem,
  Student,
  StudentSkill,
  User,
} from '../shared/types.ts';

export interface DatabaseState {
  departments: Department[];
  users: User[];
  students: Student[];
  academic_records: AcademicRecord[];
  companies: Company[];
  job_postings: JobPosting[];
  eligibility_criteria: EligibilityCriteria[];
  job_eligible_departments: JobEligibleDepartment[];
  skills: Skill[];
  student_skills: StudentSkill[];
  job_required_skills: JobRequiredSkill[];
  applications: Application[];
  application_status_history: ApplicationStatusHistory[];
  interview_rounds: InterviewRound[];
  interview_schedules: InterviewSchedule[];
  interview_results: InterviewResult[];
  placement_offers: PlacementOffer[];
  notifications: Notification[];
  admin_activity_logs: AdminActivityLog[];
  sqlTrace: SqlTraceItem[];
  counters: Record<string, number>;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'cpims_db.json');
export const RESUMES_DIR = path.join(DATA_DIR, 'resumes');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, keyHex] = parts;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(base: Date, days: number): Date {
  return new Date(base.getTime() + days * 86400000);
}

function md5Hex(input: string): string {
  return crypto.createHash('md5').update(input).digest('hex');
}

export function buildSeedDatabase(): DatabaseState {
  const now = new Date();
  const demoPasswordHash = hashPassword('Demo@123');

  const departments: Department[] = [
    { department_id: 1, code: 'CSE', name: 'Computer Science' },
    { department_id: 2, code: 'ISE', name: 'Information Science' },
    { department_id: 3, code: 'ECE', name: 'Electronics' },
    { department_id: 4, code: 'ME', name: 'Mechanical' },
    { department_id: 5, code: 'CIVIL', name: 'Civil' },
  ];

  const users: User[] = [
    {
      user_id: 1,
      email: 'admin@demo.example',
      password_hash: demoPasswordHash,
      role: 'admin',
      is_active: true,
      created_at: addDays(now, -200).toISOString(),
    },
  ];

  for (let i = 1; i <= 30; i++) {
    users.push({
      user_id: i + 1,
      email: `student${String(i).padStart(2, '0')}@demo.example`,
      password_hash: demoPasswordHash,
      role: 'student',
      is_active: true,
      created_at: addDays(now, -195).toISOString(),
    });
  }

  for (let i = 1; i <= 10; i++) {
    users.push({
      user_id: i + 31,
      email: `company${String(i).padStart(2, '0')}@demo.example`,
      password_hash: demoPasswordHash,
      role: 'company',
      is_active: true,
      created_at: addDays(now, -190).toISOString(),
    });
  }

  const firstNames = ['Aarav', 'Diya', 'Kiran', 'Meera', 'Rohan', 'Sana', 'Vikram', 'Nisha', 'Arjun', 'Priya'];
  const students: Student[] = [];
  for (let i = 1; i <= 30; i++) {
    const deptId = 1 + ((i - 1) % 5);
    const dept = departments.find((d) => d.department_id === deptId)!;
    const first = firstNames[(i - 1) % 10];
    students.push({
      student_id: i,
      user_id: i + 1,
      department_id: deptId,
      usn: `DEMO23${dept.code}${String(i).padStart(3, '0')}`,
      full_name: `${first} Demo${String(i).padStart(2, '0')}`,
      phone: `98450${String(10000 + i).slice(-5)}`,
      graduation_year: i <= 24 ? 2027 : 2028,
      resume_path: null,
      resume_original_name: null,
    });
  }

  const academic_records: AcademicRecord[] = [];
  let recordId = 1;
  for (const s of students) {
    academic_records.push({
      record_id: recordId++,
      student_id: s.student_id,
      level: '10TH',
      institution: 'Demo High School',
      year_of_passing: s.graduation_year - 6,
      percentage: 65 + ((s.student_id * 7) % 30),
      cgpa: null,
      active_backlogs: 0,
      historical_backlogs: 0,
    });
    academic_records.push({
      record_id: recordId++,
      student_id: s.student_id,
      level: '12TH',
      institution: 'Demo PU College',
      year_of_passing: s.graduation_year - 4,
      percentage: 60 + ((s.student_id * 11) % 35),
      cgpa: null,
      active_backlogs: 0,
      historical_backlogs: 0,
    });
    const activeBacklogs = s.student_id % 9 === 0 ? 1 : 0;
    const historicalBacklogs = s.student_id % 6 === 0 || s.student_id % 9 === 0 ? 1 : 0;
    academic_records.push({
      record_id: recordId++,
      student_id: s.student_id,
      level: 'DEGREE',
      institution: 'Demo Engineering College',
      year_of_passing: null,
      percentage: null,
      cgpa: Number((6 + ((s.student_id * 7) % 35) / 10).toFixed(2)),
      active_backlogs: activeBacklogs,
      historical_backlogs: historicalBacklogs,
    });
  }

  const skillNames = [
    'Python', 'SQL', 'Java', 'C', 'C++', 'JavaScript', 'HTML', 'CSS',
    'Flask', 'React', 'MySQL', 'Git', 'Linux', 'Data Structures', 'Machine Learning',
    'AWS', 'AutoCAD', 'MATLAB', 'Embedded Systems', 'Communication',
  ];
  const skills: Skill[] = skillNames.map((name, idx) => ({ skill_id: idx + 1, name }));

  const studentSkillSet = new Set<string>();
  const student_skills: StudentSkill[] = [];
  for (const s of students) {
    for (const k of skills) {
      if ((s.student_id + k.skill_id) % 4 === 0) {
        const key = `${s.student_id}-${k.skill_id}`;
        if (!studentSkillSet.has(key)) {
          studentSkillSet.add(key);
          student_skills.push({ student_id: s.student_id, skill_id: k.skill_id });
        }
      }
      if ((k.skill_id === 1 || k.skill_id === 2) && s.student_id % 2 === 1) {
        const key = `${s.student_id}-${k.skill_id}`;
        if (!studentSkillSet.has(key)) {
          studentSkillSet.add(key);
          student_skills.push({ student_id: s.student_id, skill_id: k.skill_id });
        }
      }
    }
  }

  const companyNames = [
    'Demo Nimbus Tech', 'Demo Orbit Labs', 'Demo Kaveri Systems', 'Demo Vertex Analytics',
    'Demo BluePeak Software', 'Demo Circuitry Works', 'Demo Cedar Infra', 'Demo Quanta Cloud',
    'Demo Lotus Digital', 'Demo Newleaf Startup',
  ];
  const industries = [
    'Software', 'Research', 'IT Services', 'Analytics', 'Software',
    'Electronics', 'Construction', 'Cloud', 'Marketing Tech', 'Software',
  ];
  const companies: Company[] = companyNames.map((name, idx) => {
    const i = idx + 1;
    const isPending = i === 10;
    return {
      company_id: i,
      user_id: i + 31,
      name,
      industry: industries[idx],
      website: `https://${name.toLowerCase().replace(/[^a-z0-9]/g, '')}.example`,
      location: 'Bengaluru',
      description: `${name} recruits engineering graduates and interns across campus placement drives.`,
      approval_status: isPending ? 'Pending' : 'Approved',
      approved_by: isPending ? null : 1,
      approved_at: isPending ? null : addDays(now, -185).toISOString(),
    };
  });

  const jobTitles = [
    'Software Developer Intern', 'Software Engineer', 'Data Analyst', 'Backend Developer',
    'QA Engineer', 'Embedded Intern', 'Graduate Engineer Trainee', 'Cloud Associate',
    'Web Developer Intern', 'Database Engineer', 'ML Intern', 'Support Engineer',
    'Systems Analyst', 'DevOps Intern', 'Associate Consultant',
  ];
  const internIds = new Set([1, 6, 9, 11, 14]);
  const job_postings: JobPosting[] = jobTitles.map((title, idx) => {
    const i = idx + 1;
    const isIntern = internIds.has(i);
    const isClosed = i >= 13;
    return {
      job_id: i,
      company_id: 1 + ((i - 1) % 9),
      title,
      job_type: isIntern ? 'Internship' : 'Job',
      description: `Demo opening for ${title}. Work with engineering teams on production systems, relational databases, and automated delivery pipelines.`,
      location: 'Bengaluru',
      compensation: isIntern ? 15000 + i * 1000 : 400000 + i * 50000,
      application_deadline: addDays(now, isClosed ? -10 : 45).toISOString(),
      status: isClosed ? 'Closed' : 'Open',
      created_at: addDays(now, -180).toISOString(),
    };
  });

  const eligibility_criteria: EligibilityCriteria[] = job_postings.map((j) => ({
    job_id: j.job_id,
    min_cgpa: j.job_id === 1 ? 7.5 : 6 + (j.job_id % 4) * 0.5,
    max_active_backlogs: j.job_id % 5 === 0 ? 1 : 0,
    graduation_year: 2027,
  }));

  const job_eligible_departments: JobEligibleDepartment[] = [];
  for (const j of job_postings) {
    for (const d of departments) {
      if ((j.job_id === 1 && d.department_id === 1) || (j.job_id > 1 && (j.job_id % 3 === 0 || d.department_id <= 3))) {
        job_eligible_departments.push({ job_id: j.job_id, department_id: d.department_id });
      }
    }
  }

  const job_required_skills: JobRequiredSkill[] = [];
  const jrsSet = new Set<string>();
  for (const j of job_postings) {
    const primarySkill = j.job_id % 2 === 1 ? 1 : 2;
    jrsSet.add(`${j.job_id}-${primarySkill}`);
    job_required_skills.push({ job_id: j.job_id, skill_id: primarySkill });
  }
  if (!jrsSet.has('1-2')) {
    job_required_skills.push({ job_id: 1, skill_id: 2 });
  }

  // Generate eligible (student, job) pairs matching 04_sample_data.sql
  const candidates: Array<{ student_id: number; job_id: number; hash: string }> = [];
  for (const s of students) {
    const deg = academic_records.find((ar) => ar.student_id === s.student_id && ar.level === 'DEGREE')!;
    for (const j of job_postings) {
      const crit = eligibility_criteria.find((e) => e.job_id === j.job_id)!;
      const deptOk = job_eligible_departments.some(
        (ed) => ed.job_id === j.job_id && ed.department_id === s.department_id
      );
      if (!deptOk) continue;
      if ((deg.cgpa ?? 0) < crit.min_cgpa) continue;
      if (deg.active_backlogs > crit.max_active_backlogs) continue;
      if (s.graduation_year !== crit.graduation_year) continue;
      const reqSkills = job_required_skills.filter((r) => r.job_id === j.job_id);
      const hasAll = reqSkills.every((r) => studentSkillSet.has(`${s.student_id}-${r.skill_id}`));
      if (!hasAll) continue;
      candidates.push({
        student_id: s.student_id,
        job_id: j.job_id,
        hash: md5Hex(`${s.student_id}-${j.job_id}`),
      });
    }
  }
  candidates.sort((a, b) => a.hash.localeCompare(b.hash));

  const statusCycle: ApplicationStatus[] = [
    'Applied', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Selected', 'Rejected', 'Withdrawn',
  ];
  const applications: Application[] = candidates.slice(0, 60).map((c, idx) => {
    const appId = idx + 1;
    const mod = appId % 7;
    const status = statusCycle[mod];
    const appliedDate = addDays(now, -(20 + ((c.student_id * 13 + c.job_id * 7) % 140)));
    return {
      application_id: appId,
      student_id: c.student_id,
      job_id: c.job_id,
      status,
      rejection_reason: status === 'Rejected' ? 'Did not clear the aptitude round' : null,
      applied_at: appliedDate.toISOString(),
      updated_at: addDays(appliedDate, 5).toISOString(),
    };
  });

  const application_status_history: ApplicationStatusHistory[] = [];
  let historyId = 1;
  for (const a of applications) {
    application_status_history.push({
      history_id: historyId++,
      application_id: a.application_id,
      old_status: null,
      new_status: 'Applied',
      changed_by: null,
      changed_at: a.applied_at,
    });
    if (a.status !== 'Applied') {
      application_status_history.push({
        history_id: historyId++,
        application_id: a.application_id,
        old_status: 'Applied',
        new_status: a.status,
        changed_by: 1,
        changed_at: addDays(new Date(a.applied_at), 5).toISOString(),
      });
    }
  }

  const interview_rounds: InterviewRound[] = [
    { round_id: 1, name: 'Aptitude Round', sequence_no: 1 },
    { round_id: 2, name: 'Technical Round 1', sequence_no: 2 },
    { round_id: 3, name: 'Technical Round 2', sequence_no: 3 },
    { round_id: 4, name: 'HR Round', sequence_no: 4 },
    { round_id: 5, name: 'Final Interview', sequence_no: 5 },
  ];

  const interview_schedules: InterviewSchedule[] = [];
  let scheduleId = 1;
  for (const a of applications) {
    const applied = new Date(a.applied_at);
    if (a.status === 'Interview Scheduled' || a.status === 'Selected' || a.status === 'Rejected') {
      interview_schedules.push({
        schedule_id: scheduleId++,
        application_id: a.application_id,
        round_id: 1,
        scheduled_at: addDays(applied, 7).toISOString(),
        mode: 'Offline',
        meeting_link: null,
        venue: 'Demo Seminar Hall',
        status: 'Completed',
      });
    }
    if (a.status === 'Selected') {
      for (const rId of [2, 4]) {
        interview_schedules.push({
          schedule_id: scheduleId++,
          application_id: a.application_id,
          round_id: rId,
          scheduled_at: addDays(applied, 8 + rId).toISOString(),
          mode: 'Online',
          meeting_link: 'https://meet.example/demo',
          venue: null,
          status: 'Completed',
        });
      }
    }
    if (a.status === 'Interview Scheduled') {
      interview_schedules.push({
        schedule_id: scheduleId++,
        application_id: a.application_id,
        round_id: 2,
        scheduled_at: addDays(now, 7).toISOString(),
        mode: 'Online',
        meeting_link: 'https://meet.example/demo',
        venue: null,
        status: 'Scheduled',
      });
    }
  }

  const interview_results: InterviewResult[] = [];
  let resultId = 1;
  for (const sch of interview_schedules) {
    if (sch.status === 'Completed') {
      const app = applications.find((a) => a.application_id === sch.application_id)!;
      interview_results.push({
        result_id: resultId++,
        schedule_id: sch.schedule_id,
        result: app.status === 'Rejected' ? 'Fail' : 'Pass',
        feedback: 'Demo feedback',
        recorded_at: addDays(new Date(sch.scheduled_at), 1).toISOString(),
      });
    }
  }

  // Offers: one per Selected application, at most one Accepted per student
  const selectedApps = applications.filter((a) => a.status === 'Selected');
  const studentOfferRank = new Map<number, number>();
  const placement_offers: PlacementOffer[] = [];
  let offerId = 1;
  const offerCycle: PlacementOffer['status'][] = ['Accepted', 'Pending', 'Accepted', 'Expired'];
  for (const a of selectedApps) {
    const rank = (studentOfferRank.get(a.student_id) ?? 0) + 1;
    studentOfferRank.set(a.student_id, rank);
    const job = job_postings.find((j) => j.job_id === a.job_id)!;
    const status: PlacementOffer['status'] =
      rank > 1 ? 'Rejected' : offerCycle[Math.floor(a.application_id / 7) % 4];
    const offerDate = isoDate(addDays(now, -10));
    const responseDeadline = isoDate(addDays(now, status === 'Expired' ? -1 : 14));
    const joiningDate = status === 'Accepted' ? isoDate(addDays(now, 180)) : null;
    placement_offers.push({
      offer_id: offerId++,
      application_id: a.application_id,
      amount: job.compensation,
      offer_date: offerDate,
      response_deadline: responseDeadline,
      joining_date: joiningDate,
      status,
    });
  }

  const notifications: Notification[] = [];
  let notifId = 1;
  for (const a of applications) {
    const s = students.find((st) => st.student_id === a.student_id)!;
    const j = job_postings.find((jp) => jp.job_id === a.job_id)!;
    notifications.push({
      notification_id: notifId++,
      user_id: s.user_id,
      message: `Your application for ${j.title} is now: ${a.status}`,
      is_read: false,
      created_at: a.updated_at,
    });
  }

  const admin_activity_logs: AdminActivityLog[] = companies
    .filter((c) => c.approval_status === 'Approved')
    .map((c, idx) => ({
      log_id: idx + 1,
      admin_user_id: 1,
      action: 'Approved company',
      entity_type: 'company',
      entity_id: c.company_id,
      created_at: c.approved_at || now.toISOString(),
    }));

  return {
    departments,
    users,
    students,
    academic_records,
    companies,
    job_postings,
    eligibility_criteria,
    job_eligible_departments,
    skills,
    student_skills,
    job_required_skills,
    applications,
    application_status_history,
    interview_rounds,
    interview_schedules,
    interview_results,
    placement_offers,
    notifications,
    admin_activity_logs,
    sqlTrace: [
      {
        id: 1,
        timestamp: now.toISOString(),
        objectType: 'QUERY',
        objectName: '04_sample_data.sql',
        status: 'OK',
        detail: `Seeded 19 tables: ${students.length} students, ${companies.length} companies, ${job_postings.length} jobs, ${applications.length} applications, ${interview_schedules.length} interviews, ${placement_offers.length} offers.`,
      },
    ],
    counters: {
      user_id: users.length + 1,
      student_id: students.length + 1,
      record_id: recordId,
      company_id: companies.length + 1,
      job_id: job_postings.length + 1,
      skill_id: skills.length + 1,
      application_id: applications.length + 1,
      history_id: historyId,
      round_id: interview_rounds.length + 1,
      schedule_id: scheduleId,
      result_id: resultId,
      offer_id: offerId,
      notification_id: notifId,
      log_id: admin_activity_logs.length + 1,
      department_id: departments.length + 1,
      trace_id: 2,
    },
  };
}

let state: DatabaseState;

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(RESUMES_DIR)) fs.mkdirSync(RESUMES_DIR, { recursive: true });
}

export function loadDatabase(): DatabaseState {
  ensureDirs();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      state = JSON.parse(raw) as DatabaseState;
      return state;
    } catch {
      // Fall through to rebuild
    }
  }
  state = buildSeedDatabase();
  saveDatabase();
  return state;
}

export function getDb(): DatabaseState {
  if (!state) return loadDatabase();
  return state;
}

export function saveDatabase() {
  ensureDirs();
  fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

export function resetDatabase(): DatabaseState {
  state = buildSeedDatabase();
  saveDatabase();
  return state;
}

export function nextId(key: string): number {
  const db = getDb();
  const val = db.counters[key] ?? 1;
  db.counters[key] = val + 1;
  return val;
}

export function traceSql(
  objectType: SqlTraceItem['objectType'],
  objectName: string,
  status: 'OK' | 'ERROR',
  detail: string
) {
  const db = getDb();
  db.sqlTrace.unshift({
    id: nextId('trace_id'),
    timestamp: new Date().toISOString(),
    objectType,
    objectName,
    status,
    detail,
  });
  if (db.sqlTrace.length > 80) db.sqlTrace.length = 80;
}

export function checkEligibility(studentId: number, jobId: number, db = getDb()): EligibilityResult {
  const student = db.students.find((s) => s.student_id === studentId);
  const job = db.job_postings.find((j) => j.job_id === jobId);
  if (!student || !job) {
    return {
      eligible: false,
      reasons: ['Student or job posting not found.'],
      missingSkills: [],
      checks: [],
    };
  }
  const company = db.companies.find((c) => c.company_id === job.company_id);
  const compUser = company ? db.users.find((u) => u.user_id === company.user_id) : undefined;
  const degree = db.academic_records.find((ar) => ar.student_id === studentId && ar.level === 'DEGREE');
  const criteria = db.eligibility_criteria.find((e) => e.job_id === jobId);
  const eligibleDeptIds = db.job_eligible_departments
    .filter((d) => d.job_id === jobId)
    .map((d) => d.department_id);
  const eligibleDeptCodes = eligibleDeptIds
    .map((id) => db.departments.find((d) => d.department_id === id)?.code ?? String(id));
  const studentDeptCode = db.departments.find((d) => d.department_id === student.department_id)?.code ?? 'Unknown';
  const reqSkillIds = db.job_required_skills.filter((r) => r.job_id === jobId).map((r) => r.skill_id);
  const studentSkillIds = new Set(db.student_skills.filter((ss) => ss.student_id === studentId).map((ss) => ss.skill_id));
  const missingSkills = reqSkillIds
    .filter((id) => !studentSkillIds.has(id))
    .map((id) => db.skills.find((k) => k.skill_id === id)?.name ?? `Skill #${id}`);

  const checks = [
    {
      rule: 'Company Approval',
      passed: Boolean(company && company.approval_status === 'Approved' && compUser?.is_active),
      expected: 'Approved & Active',
      actual: company ? `${company.approval_status}${compUser?.is_active ? '' : ' (Inactive)'}` : 'Missing',
      message: 'Company is not approved or active.',
    },
    {
      rule: 'Posting Status',
      passed: job.status === 'Open',
      expected: 'Open',
      actual: job.status,
      message: `Posting is currently ${job.status}.`,
    },
    {
      rule: 'Application Deadline',
      passed: new Date(job.application_deadline).getTime() > Date.now(),
      expected: `After ${new Date().toISOString().slice(0, 10)}`,
      actual: job.application_deadline.slice(0, 10),
      message: 'Application deadline has passed.',
    },
    {
      rule: 'Minimum CGPA',
      passed: degree?.cgpa != null && criteria != null && degree.cgpa >= criteria.min_cgpa,
      expected: criteria ? `>= ${criteria.min_cgpa.toFixed(2)}` : 'Configured',
      actual: degree?.cgpa != null ? degree.cgpa.toFixed(2) : 'Not added',
      message:
        degree?.cgpa == null
          ? 'Degree CGPA record is missing.'
          : `CGPA ${degree.cgpa.toFixed(2)} is below required ${criteria?.min_cgpa.toFixed(2)}.`,
    },
    {
      rule: 'Maximum Active Backlogs',
      passed: degree != null && criteria != null && degree.active_backlogs <= criteria.max_active_backlogs,
      expected: criteria ? `<= ${criteria.max_active_backlogs}` : 'Configured',
      actual: degree != null ? String(degree.active_backlogs) : 'Not added',
      message:
        degree == null
          ? 'Degree backlog record is missing.'
          : `Active backlogs (${degree.active_backlogs}) exceed limit (${criteria?.max_active_backlogs}).`,
    },
    {
      rule: 'Graduation Year',
      passed: criteria != null && student.graduation_year === criteria.graduation_year,
      expected: criteria ? String(criteria.graduation_year) : 'Configured',
      actual: String(student.graduation_year),
      message: `Graduation year ${student.graduation_year} does not match ${criteria?.graduation_year}.`,
    },
    {
      rule: 'Eligible Department',
      passed: eligibleDeptIds.includes(student.department_id),
      expected: eligibleDeptCodes.join(', ') || 'None',
      actual: studentDeptCode,
      message: `Department ${studentDeptCode} is not in eligible departments (${eligibleDeptCodes.join(', ')}).`,
    },
    {
      rule: 'Required Technical Skills',
      passed: missingSkills.length === 0,
      expected: reqSkillIds.map((id) => db.skills.find((k) => k.skill_id === id)?.name).join(', ') || 'None',
      actual: missingSkills.length === 0 ? 'All matched' : `Missing: ${missingSkills.join(', ')}`,
      message: `Missing required skills: ${missingSkills.join(', ')}.`,
    },
  ];

  const reasons = checks.filter((c) => !c.passed).map((c) => c.message);
  return {
    eligible: reasons.length === 0,
    reasons,
    missingSkills,
    checks,
  };
}

export function expireOverdueOffers(db = getDb()): number {
  const today = isoDate(new Date());
  let expired = 0;
  for (const po of db.placement_offers) {
    if (po.status === 'Pending' && po.response_deadline < today) {
      po.status = 'Expired';
      expired++;
    }
  }
  if (expired > 0) saveDatabase();
  return expired;
}

export function enrichJob(job: JobPosting, studentId?: number, db = getDb()): EnrichedJob {
  const company = db.companies.find((c) => c.company_id === job.company_id);
  const compUser = company ? db.users.find((u) => u.user_id === company.user_id) : undefined;
  const criteria = db.eligibility_criteria.find((e) => e.job_id === job.job_id) ?? null;
  const deptIds = db.job_eligible_departments.filter((d) => d.job_id === job.job_id).map((d) => d.department_id);
  const deptCodes = deptIds.map((id) => db.departments.find((d) => d.department_id === id)?.code ?? String(id));
  const skillIds = db.job_required_skills.filter((r) => r.job_id === job.job_id).map((r) => r.skill_id);
  const skillNames = skillIds.map((id) => db.skills.find((k) => k.skill_id === id)?.name ?? String(id));
  const appCount = db.applications.filter((a) => a.job_id === job.job_id).length;
  const myApp = studentId
    ? db.applications.find((a) => a.job_id === job.job_id && a.student_id === studentId)
    : undefined;
  return {
    ...job,
    company_name: company?.name ?? 'Unknown Company',
    company_industry: company?.industry ?? '',
    company_approval_status: company?.approval_status ?? 'Pending',
    company_is_active: compUser?.is_active ?? false,
    criteria,
    eligible_department_ids: deptIds,
    eligible_department_codes: deptCodes,
    required_skill_ids: skillIds,
    required_skill_names: skillNames,
    application_count: appCount,
    my_application_id: myApp?.application_id ?? null,
    my_application_status: myApp?.status ?? null,
    eligibility: studentId ? checkEligibility(studentId, job.job_id, db) : null,
  };
}

export function spUpdateApplicationStatus(
  applicationId: number,
  newStatus: ApplicationStatus,
  rejectionReason: string | null,
  changedBy: number | null,
  allowInterviewTrigger = false
): Application {
  const db = getDb();
  const app = db.applications.find((a) => a.application_id === applicationId);
  if (!app) throw Object.assign(new Error('Application not found.'), { statusCode: 404 });

  const oldStatus = app.status;
  if (oldStatus === newStatus) return app;

  // Trigger trg_app_before_update_transition
  if (oldStatus === 'Rejected' || oldStatus === 'Withdrawn') {
    traceSql('TRIGGER', 'trg_app_before_update_transition', 'ERROR', `Error 1644: Cannot change ${oldStatus} to ${newStatus}.`);
    throw Object.assign(new Error(`Cannot change ${oldStatus} to ${newStatus}.`), { statusCode: 409 });
  }
  if (oldStatus === 'Selected' && newStatus !== 'Rejected') {
    traceSql('TRIGGER', 'trg_app_before_update_transition', 'ERROR', `Error 1644: Selected application cannot move to ${newStatus}.`);
    throw Object.assign(new Error(`Selected application cannot move to ${newStatus}.`), { statusCode: 409 });
  }
  if (newStatus === 'Interview Scheduled' && !allowInterviewTrigger) {
    throw Object.assign(new Error('Use Interview Scheduling to move a candidate to Interview Scheduled.'), { statusCode: 400 });
  }

  // Forward progression check
  if (newStatus === 'Rejected') {
    if (!rejectionReason || !rejectionReason.trim()) {
      traceSql('CONSTRAINT', 'chk_applications_reason', 'ERROR', 'CHECK constraint violated: rejection_reason is required when status = Rejected.');
      throw Object.assign(new Error('A rejection reason is required.'), { statusCode: 400 });
    }
  }

  // When moving to Selected, ensure no pending or non-Pass interviews
  if (newStatus === 'Selected') {
    const schedules = db.interview_schedules.filter((s) => s.application_id === applicationId && s.status !== 'Cancelled');
    for (const s of schedules) {
      if (s.status === 'Scheduled') {
        throw Object.assign(new Error('Cannot select candidate while an interview round is still Scheduled.'), { statusCode: 409 });
      }
      const res = db.interview_results.find((r) => r.schedule_id === s.schedule_id);
      if (!res || res.result !== 'Pass') {
        throw Object.assign(new Error('Cannot select candidate until all scheduled interview rounds are marked Pass.'), { statusCode: 409 });
      }
    }
  }

  // Allowed workflow transitions
  const allowed: Record<ApplicationStatus, ApplicationStatus[]> = {
    Applied: ['Under Review', 'Shortlisted', 'Selected', 'Rejected', 'Withdrawn'],
    'Under Review': ['Shortlisted', 'Selected', 'Rejected', 'Withdrawn'],
    Shortlisted: ['Interview Scheduled', 'Selected', 'Rejected', 'Withdrawn'],
    'Interview Scheduled': ['Shortlisted', 'Selected', 'Rejected', 'Withdrawn'],
    Selected: ['Rejected'],
    Rejected: [],
    Withdrawn: [],
  };
  if (!allowed[oldStatus].includes(newStatus)) {
    throw Object.assign(new Error(`Transition from ${oldStatus} to ${newStatus} is not allowed.`), { statusCode: 409 });
  }

  app.status = newStatus;
  app.rejection_reason = newStatus === 'Rejected' ? rejectionReason!.trim() : null;
  app.updated_at = new Date().toISOString();

  // Trigger: trg_app_after_update_history
  db.application_status_history.push({
    history_id: nextId('history_id'),
    application_id: applicationId,
    old_status: oldStatus,
    new_status: newStatus,
    changed_by: changedBy,
    changed_at: app.updated_at,
  });

  // Trigger: trg_app_after_update_notify
  const student = db.students.find((s) => s.student_id === app.student_id);
  const job = db.job_postings.find((j) => j.job_id === app.job_id);
  if (student && job) {
    db.notifications.push({
      notification_id: nextId('notification_id'),
      user_id: student.user_id,
      message: `Your application for ${job.title} is now: ${newStatus}`,
      is_read: false,
      created_at: app.updated_at,
    });
  }

  // Trigger: trg_app_after_update_cancel_interviews
  let cancelledCount = 0;
  if (newStatus === 'Rejected' || newStatus === 'Withdrawn') {
    for (const s of db.interview_schedules) {
      if (s.application_id === applicationId && s.status === 'Scheduled') {
        s.status = 'Cancelled';
        cancelledCount++;
      }
    }
  }

  traceSql(
    'PROCEDURE',
    'sp_update_application_status',
    'OK',
    `App #${applicationId}: ${oldStatus} -> ${newStatus} (history trigger fired, notification sent${cancelledCount ? `, ${cancelledCount} interview(s) cancelled` : ''}).`
  );
  saveDatabase();
  return app;
}

export function computeAnalytics(db = getDb()): AnalyticsSummary {
  expireOverdueOffers(db);
  const totalStudents = db.students.length;
  const approvedCompanies = db.companies.filter((c) => c.approval_status === 'Approved').length;
  const pendingCompanies = db.companies.filter((c) => c.approval_status === 'Pending').length;
  const jobs = db.job_postings.filter((j) => j.job_type === 'Job');
  const interns = db.job_postings.filter((j) => j.job_type === 'Internship');
  const openJobs = jobs.filter((j) => j.status === 'Open').length;
  const openInternships = interns.filter((j) => j.status === 'Open').length;

  const acceptedOffers = db.placement_offers.filter((po) => po.status === 'Accepted');
  const placedStudentSet = new Set<number>();
  const acceptedJobAmounts: number[] = [];
  let acceptedInternshipOffers = 0;

  for (const po of acceptedOffers) {
    const app = db.applications.find((a) => a.application_id === po.application_id);
    if (!app) continue;
    placedStudentSet.add(app.student_id);
    const job = db.job_postings.find((j) => j.job_id === app.job_id);
    if (job?.job_type === 'Job') {
      acceptedJobAmounts.push(po.amount);
    } else if (job?.job_type === 'Internship') {
      acceptedInternshipOffers++;
    }
  }

  const totalPlacedStudents = placedStudentSet.size;
  const placementPercentage = totalStudents === 0 ? 0 : Number(((totalPlacedStudents * 100) / totalStudents).toFixed(1));
  const averagePackage =
    acceptedJobAmounts.length === 0
      ? 0
      : Math.round(acceptedJobAmounts.reduce((sum, x) => sum + x, 0) / acceptedJobAmounts.length);
  const highestPackage = acceptedJobAmounts.length === 0 ? 0 : Math.max(...acceptedJobAmounts);

  const departmentStats = db.departments.map((d) => {
    const deptStudents = db.students.filter((s) => s.department_id === d.department_id);
    const deptPlaced = deptStudents.filter((s) => placedStudentSet.has(s.student_id)).length;
    const deptJobOffers = acceptedOffers
      .map((po) => {
        const app = db.applications.find((a) => a.application_id === po.application_id);
        if (!app) return null;
        const st = db.students.find((s) => s.student_id === app.student_id);
        const jb = db.job_postings.find((j) => j.job_id === app.job_id);
        if (st?.department_id === d.department_id && jb?.job_type === 'Job') return po.amount;
        return null;
      })
      .filter((x): x is number => x !== null);
    return {
      department_id: d.department_id,
      code: d.code,
      name: d.name,
      total_students: deptStudents.length,
      placed_students: deptPlaced,
      placement_pct: deptStudents.length ? Number(((deptPlaced * 100) / deptStudents.length).toFixed(1)) : 0,
      avg_ctc: deptJobOffers.length
        ? Math.round(deptJobOffers.reduce((sum, x) => sum + x, 0) / deptJobOffers.length)
        : 0,
    };
  });

  const companyStats = db.companies.map((c) => {
    const compJobs = db.job_postings.filter((j) => j.company_id === c.company_id);
    const compJobIds = new Set(compJobs.map((j) => j.job_id));
    const compApps = db.applications.filter((a) => compJobIds.has(a.job_id));
    const compAppIds = new Set(compApps.map((a) => a.application_id));
    return {
      company_id: c.company_id,
      name: c.name,
      industry: c.industry,
      approval_status: c.approval_status,
      total_postings: compJobs.length,
      total_applications: compApps.length,
      selected_count: compApps.filter((a) => a.status === 'Selected').length,
      accepted_offers: acceptedOffers.filter((po) => compAppIds.has(po.application_id)).length,
    };
  });

  const statuses: ApplicationStatus[] = [
    'Applied',
    'Under Review',
    'Shortlisted',
    'Interview Scheduled',
    'Selected',
    'Rejected',
    'Withdrawn',
  ];
  const statusDistribution = statuses.map((status) => ({
    status,
    count: db.applications.filter((a) => a.status === status).length,
  }));

  // Group applications by YYYY-MM
  const monthMap = new Map<string, { applications: number; selected: number; offers: number }>();
  for (const a of db.applications) {
    const month = a.applied_at.slice(0, 7);
    const cur = monthMap.get(month) ?? { applications: 0, selected: 0, offers: 0 };
    cur.applications++;
    if (a.status === 'Selected') cur.selected++;
    monthMap.set(month, cur);
  }
  for (const po of db.placement_offers) {
    const month = po.offer_date.slice(0, 7);
    const cur = monthMap.get(month) ?? { applications: 0, selected: 0, offers: 0 };
    cur.offers++;
    monthMap.set(month, cur);
  }
  const monthlyTrends = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, counts]) => ({ month, ...counts }));

  return {
    totalStudents,
    totalCompanies: db.companies.length,
    approvedCompanies,
    pendingCompanies,
    totalJobs: jobs.length,
    openJobs,
    totalInternships: interns.length,
    openInternships,
    totalApplications: db.applications.length,
    shortlistedCount: db.applications.filter((a) => a.status === 'Shortlisted' || a.status === 'Interview Scheduled').length,
    selectedCount: db.applications.filter((a) => a.status === 'Selected').length,
    totalPlacedStudents,
    placementPercentage,
    averagePackage,
    highestPackage,
    acceptedJobOffers: acceptedJobAmounts.length,
    acceptedInternshipOffers,
    departmentStats,
    companyStats,
    statusDistribution,
    monthlyTrends,
  };
}

export function runView(viewName: string, db = getDb()): Array<Record<string, unknown>> {
  expireOverdueOffers(db);
  const analytics = computeAnalytics(db);
  switch (viewName) {
    case 'vw_department_placement':
      traceSql('VIEW', 'vw_department_placement', 'OK', `Returned ${analytics.departmentStats.length} department rows.`);
      return analytics.departmentStats;
    case 'vw_company_recruitment':
      traceSql('VIEW', 'vw_company_recruitment', 'OK', `Returned ${analytics.companyStats.length} company rows.`);
      return analytics.companyStats;
    case 'vw_open_jobs_summary': {
      const rows = db.job_postings
        .filter((j) => {
          const c = db.companies.find((co) => co.company_id === j.company_id);
          const u = c ? db.users.find((us) => us.user_id === c.user_id) : undefined;
          return j.status === 'Open' && c?.approval_status === 'Approved' && u?.is_active && new Date(j.application_deadline) > new Date();
        })
        .map((j) => {
          const c = db.companies.find((co) => co.company_id === j.company_id)!;
          const e = db.eligibility_criteria.find((ec) => ec.job_id === j.job_id);
          return {
            job_id: j.job_id,
            company_name: c.name,
            title: j.title,
            job_type: j.job_type,
            compensation: j.compensation,
            min_cgpa: e?.min_cgpa ?? 0,
            max_active_backlogs: e?.max_active_backlogs ?? 0,
            graduation_year: e?.graduation_year ?? 2027,
            deadline: j.application_deadline.slice(0, 10),
            applications: db.applications.filter((a) => a.job_id === j.job_id).length,
          };
        });
      traceSql('VIEW', 'vw_open_jobs_summary', 'OK', `Returned ${rows.length} open posting rows.`);
      return rows;
    }
    case 'vw_student_full_profile': {
      const rows = db.students.map((s) => {
        const u = db.users.find((us) => us.user_id === s.user_id);
        const d = db.departments.find((dp) => dp.department_id === s.department_id);
        const ar = db.academic_records.find((r) => r.student_id === s.student_id && r.level === 'DEGREE');
        return {
          student_id: s.student_id,
          usn: s.usn,
          full_name: s.full_name,
          email: u?.email ?? '',
          department: d?.code ?? '',
          grad_year: s.graduation_year,
          cgpa: ar?.cgpa ?? null,
          active_backlogs: ar?.active_backlogs ?? 0,
          skills: db.student_skills.filter((ss) => ss.student_id === s.student_id).length,
          applications: db.applications.filter((a) => a.student_id === s.student_id).length,
        };
      });
      traceSql('VIEW', 'vw_student_full_profile', 'OK', `Returned ${rows.length} student profile rows.`);
      return rows;
    }
    case 'vw_placement_offers_report': {
      const rows = getEnrichedOffers(db).map((o) => ({
        offer_id: o.offer_id,
        usn: o.student_usn,
        student_name: o.student_name,
        department: o.department_code,
        company_name: o.company_name,
        job_title: o.job_title,
        job_type: o.job_type,
        amount: o.amount,
        offer_date: o.offer_date,
        response_deadline: o.response_deadline,
        status: o.status,
      }));
      traceSql('VIEW', 'vw_placement_offers_report', 'OK', `Returned ${rows.length} offer rows.`);
      return rows;
    }
    default:
      throw Object.assign(new Error('Unknown view name.'), { statusCode: 400 });
  }
}

export function getEnrichedOffers(db = getDb()): EnrichedOffer[] {
  expireOverdueOffers(db);
  return db.placement_offers.map((po) => {
    const app = db.applications.find((a) => a.application_id === po.application_id)!;
    const student = db.students.find((s) => s.student_id === app.student_id)!;
    const dept = db.departments.find((d) => d.department_id === student.department_id)!;
    const job = db.job_postings.find((j) => j.job_id === app.job_id)!;
    const company = db.companies.find((c) => c.company_id === job.company_id)!;
    return {
      ...po,
      student_id: student.student_id,
      student_name: student.full_name,
      student_usn: student.usn,
      department_code: dept.code,
      job_id: job.job_id,
      job_title: job.title,
      job_type: job.job_type,
      company_id: company.company_id,
      company_name: company.name,
    };
  });
}

export function getEnrichedInterviews(includeFeedback: boolean, db = getDb()): EnrichedInterview[] {
  return db.interview_schedules.map((sch) => {
    const app = db.applications.find((a) => a.application_id === sch.application_id)!;
    const student = db.students.find((s) => s.student_id === app.student_id)!;
    const job = db.job_postings.find((j) => j.job_id === app.job_id)!;
    const company = db.companies.find((c) => c.company_id === job.company_id)!;
    const round = db.interview_rounds.find((r) => r.round_id === sch.round_id)!;
    const rawRes = db.interview_results.find((r) => r.schedule_id === sch.schedule_id) ?? null;
    return {
      ...sch,
      round_name: round.name,
      sequence_no: round.sequence_no,
      result: rawRes ? { ...rawRes, feedback: includeFeedback ? rawRes.feedback : null } : null,
      student_name: student.full_name,
      student_usn: student.usn,
      job_title: job.title,
      company_name: company.name,
      job_type: job.job_type,
      application_status: app.status,
    };
  });
}

export function getTableRowCounts(db = getDb()) {
  return [
    { table: 'departments', count: db.departments.length, group: 'Core' },
    { table: 'users', count: db.users.length, group: 'Auth' },
    { table: 'students', count: db.students.length, group: 'Students' },
    { table: 'academic_records', count: db.academic_records.length, group: 'Students' },
    { table: 'companies', count: db.companies.length, group: 'Recruiters' },
    { table: 'job_postings', count: db.job_postings.length, group: 'Jobs' },
    { table: 'eligibility_criteria', count: db.eligibility_criteria.length, group: 'Jobs' },
    { table: 'job_eligible_departments', count: db.job_eligible_departments.length, group: 'Junction (1NF)' },
    { table: 'skills', count: db.skills.length, group: 'Skills' },
    { table: 'student_skills', count: db.student_skills.length, group: 'Junction (M:N)' },
    { table: 'job_required_skills', count: db.job_required_skills.length, group: 'Junction (M:N)' },
    { table: 'applications', count: db.applications.length, group: 'Workflow' },
    { table: 'application_status_history', count: db.application_status_history.length, group: 'Audit' },
    { table: 'interview_rounds', count: db.interview_rounds.length, group: 'Interviews' },
    { table: 'interview_schedules', count: db.interview_schedules.length, group: 'Interviews' },
    { table: 'interview_results', count: db.interview_results.length, group: 'Interviews' },
    { table: 'placement_offers', count: db.placement_offers.length, group: 'Offers (3NF)' },
    { table: 'notifications', count: db.notifications.length, group: 'System' },
    { table: 'admin_activity_logs', count: db.admin_activity_logs.length, group: 'Audit' },
  ];
}
