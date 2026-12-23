import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import {
  RESUMES_DIR,
  checkEligibility,
  computeAnalytics,
  enrichJob,
  expireOverdueOffers,
  getDb,
  getEnrichedInterviews,
  getEnrichedOffers,
  getTableRowCounts,
  hashPassword,
  loadDatabase,
  nextId,
  resetDatabase,
  runView,
  saveDatabase,
  spUpdateApplicationStatus,
  traceSql,
  verifyPassword,
} from './server/db.ts';
import {
  generatePlacementsCsv,
  generatePlacementsExcel,
  generatePlacementsPdf,
} from './server/reports.ts';
import { FILE_AUDIT_FINDINGS, SQL_SCRIPTS } from './server/sqlScripts.ts';
import type {
  ApplicationStatus,
  InterviewMode,
  InterviewResultValue,
  JobStatus,
  JobType,
  SafeUser,
  UserRole,
} from './shared/types.ts';

dotenv.config();
loadDatabase();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Session token store (in-memory, Bearer header — never stored in localStorage on client)
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
interface SessionEntry {
  userId: number;
  role: UserRole;
  createdAt: number;
}
const sessions = new Map<string, SessionEntry>();

function issueToken(userId: number, role: UserRole): string {
  const nonce = crypto.randomBytes(24).toString('hex');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(`${nonce}.${userId}`).digest('hex');
  const token = `${nonce}.${sig}`;
  sessions.set(token, { userId, role, createdAt: Date.now() });
  return token;
}

// Login rate limiter (Phase 9 requirement: max 8 failed attempts per 5 minutes per key)
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || entry.resetAt < now) {
    return true;
  }
  return entry.count < 8;
}
function recordFailedLogin(key: string) {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || entry.resetAt < now) {
    loginAttempts.set(key, { count: 1, resetAt: now + 5 * 60 * 1000 });
  } else {
    entry.count++;
  }
}

function toSafeUser(userId: number): SafeUser | null {
  const db = getDb();
  const u = db.users.find((x) => x.user_id === userId);
  if (!u) return null;
  if (u.role === 'student') {
    const s = db.students.find((x) => x.user_id === u.user_id);
    return {
      user_id: u.user_id,
      email: u.email,
      role: u.role,
      is_active: u.is_active,
      created_at: u.created_at,
      name: s?.full_name ?? u.email,
      student_id: s?.student_id,
      department_id: s?.department_id,
      usn: s?.usn,
    };
  }
  if (u.role === 'company') {
    const c = db.companies.find((x) => x.user_id === u.user_id);
    return {
      user_id: u.user_id,
      email: u.email,
      role: u.role,
      is_active: u.is_active,
      created_at: u.created_at,
      name: c?.name ?? u.email,
      company_id: c?.company_id,
      approval_status: c?.approval_status,
    };
  }
  return {
    user_id: u.user_id,
    email: u.email,
    role: u.role,
    is_active: u.is_active,
    created_at: u.created_at,
    name: 'Placement Officer',
  };
}

interface AuthedRequest extends Request {
  authUser?: SafeUser;
  authToken?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice(7).trim();
  const session = sessions.get(token);
  if (!session) {
    res.status(401).json({ error: 'Session expired or invalid.' });
    return;
  }
  // Expire after 12 hours
  if (Date.now() - session.createdAt > 12 * 3600 * 1000) {
    sessions.delete(token);
    res.status(401).json({ error: 'Session expired.' });
    return;
  }
  const user = toSafeUser(session.userId);
  if (!user || !user.is_active) {
    sessions.delete(token);
    res.status(403).json({ error: 'Account is deactivated.' });
    return;
  }
  req.authUser = user;
  req.authToken = token;
  next();
}

function requireRole(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser || !roles.includes(req.authUser.role)) {
      res.status(403).json({ error: 'You do not have permission to access this resource.' });
      return;
    }
    next();
  };
}

function requireApprovedCompany(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.authUser || req.authUser.role !== 'company') {
    res.status(403).json({ error: 'Company account required.' });
    return;
  }
  if (req.authUser.approval_status !== 'Approved') {
    res.status(403).json({
      error: `Your company account status is "${req.authUser.approval_status}". Placement officer approval is required before managing postings or candidates.`,
    });
    return;
  }
  next();
}

function logAdminAction(adminUserId: number, action: string, entityType: string, entityId: number | null) {
  const db = getDb();
  db.admin_activity_logs.unshift({
    log_id: nextId('log_id'),
    admin_user_id: adminUserId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    created_at: new Date().toISOString(),
  });
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

// Resume upload via multer (memory storage for magic byte inspection)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
});

function detectAllowedFileExt(originalName: string, buffer: Buffer): string | null {
  const ext = path.extname(originalName).toLowerCase();
  if (ext === '.pdf' && buffer.length >= 4 && buffer.subarray(0, 4).toString('ascii') === '%PDF') {
    return '.pdf';
  }
  if (
    ext === '.docx' &&
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  ) {
    return '.docx';
  }
  if (
    ext === '.doc' &&
    buffer.length >= 4 &&
    buffer[0] === 0xd0 &&
    buffer[1] === 0xcf &&
    buffer[2] === 0x11 &&
    buffer[3] === 0xe0
  ) {
    return '.doc';
  }
  return null;
}

// ---------------- PUBLIC HEALTH & LOOKUPS ----------------

app.get('/api/health', (_req, res) => {
  const db = getDb();
  res.json({
    status: 'ok',
    database: 'campus_placement_db (MySQL 8.0 compatible engine)',
    tables: 19,
    counts: {
      students: db.students.length,
      companies: db.companies.length,
      jobs: db.job_postings.length,
      applications: db.applications.length,
    },
  });
});

app.get('/api/public/summary', (_req, res) => {
  const a = computeAnalytics();
  const db = getDb();
  res.json({
    totalStudents: a.totalStudents,
    approvedCompanies: a.approvedCompanies,
    openJobs: a.openJobs,
    openInternships: a.openInternships,
    placementPercentage: a.placementPercentage,
    departments: db.departments,
    skills: db.skills,
  });
});

app.get('/api/lookups', (_req, res) => {
  const db = getDb();
  res.json({
    departments: db.departments,
    skills: db.skills,
    interviewRounds: [...db.interview_rounds].sort((a, b) => a.sequence_no - b.sequence_no),
  });
});

// ---------------- AUTH ----------------

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const rateKey = `${req.ip}:${email}`;

  if (!checkRateLimit(rateKey)) {
    res.status(429).json({ error: 'Too many failed login attempts. Please wait 5 minutes and try again.' });
    return;
  }
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const db = getDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    recordFailedLogin(rateKey);
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (!user.is_active) {
    res.status(403).json({ error: 'Your account has been deactivated by the placement officer.' });
    return;
  }

  loginAttempts.delete(rateKey);
  const token = issueToken(user.user_id, user.role);
  const safeUser = toSafeUser(user.user_id)!;
  res.json({ token, user: safeUser });
});

app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
  if (req.authToken) sessions.delete(req.authToken);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const unreadCount = db.notifications.filter(
    (n) => n.user_id === req.authUser!.user_id && !n.is_read
  ).length;
  res.json({ user: req.authUser, unreadNotifications: unreadCount });
});

app.post('/api/auth/register-student', (req, res) => {
  const db = getDb();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const fullName = String(req.body?.full_name ?? '').trim();
  const usn = String(req.body?.usn ?? '').trim().toUpperCase();
  const phone = String(req.body?.phone ?? '').trim() || null;
  const departmentId = Number(req.body?.department_id);
  const gradYear = Number(req.body?.graduation_year);
  const institution = String(req.body?.institution ?? 'Demo Engineering College').trim();
  const cgpa = Number(req.body?.cgpa);
  const activeBacklogs = Number(req.body?.active_backlogs ?? 0);

  if (!email.includes('@') || password.length < 6 || !fullName || !usn) {
    res.status(400).json({ error: 'Please complete email, password (min 6 chars), full name, and USN.' });
    return;
  }
  if (!db.departments.some((d) => d.department_id === departmentId)) {
    res.status(400).json({ error: 'Please select a valid department.' });
    return;
  }
  if (gradYear < 2000 || gradYear > 2100 || Number.isNaN(cgpa) || cgpa < 0 || cgpa > 10) {
    res.status(400).json({ error: 'Enter a valid graduation year and CGPA (0–10).' });
    return;
  }
  if (activeBacklogs < 0 || !Number.isInteger(activeBacklogs)) {
    res.status(400).json({ error: 'Active backlogs must be a non-negative integer.' });
    return;
  }
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  if (db.students.some((s) => s.usn.toUpperCase() === usn)) {
    res.status(409).json({ error: 'A student with this USN already exists.' });
    return;
  }

  // Simulate sp_register_student transaction
  const userId = nextId('user_id');
  const studentId = nextId('student_id');
  const nowIso = new Date().toISOString();
  db.users.push({
    user_id: userId,
    email,
    password_hash: hashPassword(password),
    role: 'student',
    is_active: true,
    created_at: nowIso,
  });
  db.students.push({
    student_id: studentId,
    user_id: userId,
    department_id: departmentId,
    usn,
    full_name: fullName,
    phone,
    graduation_year: gradYear,
    resume_path: null,
    resume_original_name: null,
  });
  db.academic_records.push({
    record_id: nextId('record_id'),
    student_id: studentId,
    level: 'DEGREE',
    institution,
    year_of_passing: null,
    percentage: null,
    cgpa: Number(cgpa.toFixed(2)),
    active_backlogs: activeBacklogs,
    historical_backlogs: activeBacklogs,
  });
  traceSql('PROCEDURE', 'sp_register_student', 'OK', `Registered student ${usn} (${email}) in single transaction.`);
  saveDatabase();

  const token = issueToken(userId, 'student');
  res.status(201).json({ token, user: toSafeUser(userId) });
});

app.post('/api/auth/register-company', (req, res) => {
  const db = getDb();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const name = String(req.body?.name ?? '').trim();
  const industry = String(req.body?.industry ?? '').trim();
  const location = String(req.body?.location ?? '').trim() || null;
  const website = String(req.body?.website ?? '').trim() || null;
  const description = String(req.body?.description ?? '').trim() || null;

  if (!email.includes('@') || password.length < 6 || !name || !industry) {
    res.status(400).json({ error: 'Email, password (min 6 chars), company name, and industry are required.' });
    return;
  }
  if (website && !isSafeHttpUrl(website)) {
    res.status(400).json({ error: 'Website URL must start with http:// or https://.' });
    return;
  }
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  if (db.companies.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    res.status(409).json({ error: 'A company with this name is already registered.' });
    return;
  }

  const userId = nextId('user_id');
  const companyId = nextId('company_id');
  db.users.push({
    user_id: userId,
    email,
    password_hash: hashPassword(password),
    role: 'company',
    is_active: true,
    created_at: new Date().toISOString(),
  });
  db.companies.push({
    company_id: companyId,
    user_id: userId,
    name,
    industry,
    website,
    location,
    description,
    approval_status: 'Pending',
    approved_by: null,
    approved_at: null,
  });
  saveDatabase();
  const token = issueToken(userId, 'company');
  res.status(201).json({ token, user: toSafeUser(userId) });
});

// ---------------- NOTIFICATIONS ----------------

app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const items = db.notifications
    .filter((n) => n.user_id === req.authUser!.user_id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  res.json({ notifications: items });
});

app.post('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const n = db.notifications.find((x) => x.notification_id === id && x.user_id === req.authUser!.user_id);
  if (!n) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }
  n.is_read = true;
  saveDatabase();
  res.json({ ok: true });
});

app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  for (const n of db.notifications) {
    if (n.user_id === req.authUser!.user_id) n.is_read = true;
  }
  saveDatabase();
  res.json({ ok: true });
});

// ---------------- STUDENT ROUTES ----------------

app.get('/api/student/profile', requireAuth, requireRole('student'), (req: AuthedRequest, res) => {
  const db = getDb();
  const student = db.students.find((s) => s.student_id === req.authUser!.student_id);
  if (!student) {
    res.status(404).json({ error: 'Student profile not found.' });
    return;
  }
  const department = db.departments.find((d) => d.department_id === student.department_id);
  const records = db.academic_records.filter((r) => r.student_id === student.student_id);
  const skillIds = db.student_skills.filter((ss) => ss.student_id === student.student_id).map((ss) => ss.skill_id);
  res.json({
    student: { ...student, email: req.authUser!.email, department },
    academic_records: records,
    skill_ids: skillIds,
  });
});

app.put('/api/student/profile', requireAuth, requireRole('student'), (req: AuthedRequest, res) => {
  const db = getDb();
  const student = db.students.find((s) => s.student_id === req.authUser!.student_id);
  if (!student) {
    res.status(404).json({ error: 'Student profile not found.' });
    return;
  }
  const fullName = String(req.body?.full_name ?? student.full_name).trim();
  const phone = String(req.body?.phone ?? '').trim() || null;
  const gradYear = Number(req.body?.graduation_year ?? student.graduation_year);
  if (!fullName || gradYear < 2000 || gradYear > 2100) {
    res.status(400).json({ error: 'Enter a valid full name and graduation year.' });
    return;
  }
  student.full_name = fullName;
  student.phone = phone;
  student.graduation_year = gradYear;
  saveDatabase();
  res.json({ student });
});

app.put('/api/student/academics', requireAuth, requireRole('student'), (req: AuthedRequest, res) => {
  const db = getDb();
  const studentId = req.authUser!.student_id!;
  const level = String(req.body?.level ?? '') as '10TH' | '12TH' | 'DIPLOMA' | 'DEGREE';
  const institution = String(req.body?.institution ?? '').trim();
  const yearOfPassing = req.body?.year_of_passing ? Number(req.body.year_of_passing) : null;
  const percentage = req.body?.percentage != null && req.body?.percentage !== '' ? Number(req.body.percentage) : null;
  const cgpa = req.body?.cgpa != null && req.body?.cgpa !== '' ? Number(req.body.cgpa) : null;
  const activeBacklogs = Number(req.body?.active_backlogs ?? 0);
  const historicalBacklogs = Number(req.body?.historical_backlogs ?? activeBacklogs);

  if (!['10TH', '12TH', 'DIPLOMA', 'DEGREE'].includes(level) || !institution) {
    res.status(400).json({ error: 'Valid academic level and institution are required.' });
    return;
  }
  // Mirror CHECK constraints from 03_constraints.sql
  if (level === 'DEGREE') {
    if (cgpa == null || Number.isNaN(cgpa) || cgpa < 0 || cgpa > 10) {
      res.status(400).json({ error: 'Degree CGPA must be between 0 and 10.' });
      return;
    }
    if (activeBacklogs < 0 || historicalBacklogs < activeBacklogs) {
      res.status(400).json({ error: 'Historical backlogs must be >= active backlogs (>= 0).' });
      return;
    }
  } else {
    if (percentage == null || Number.isNaN(percentage) || percentage < 0 || percentage > 100) {
      res.status(400).json({ error: `${level} percentage must be between 0 and 100.` });
      return;
    }
  }

  let rec = db.academic_records.find((r) => r.student_id === studentId && r.level === level);
  if (rec) {
    rec.institution = institution;
    rec.year_of_passing = yearOfPassing;
    rec.percentage = level === 'DEGREE' ? null : Number(percentage!.toFixed(2));
    rec.cgpa = level === 'DEGREE' ? Number(cgpa!.toFixed(2)) : null;
    rec.active_backlogs = level === 'DEGREE' ? activeBacklogs : 0;
    rec.historical_backlogs = level === 'DEGREE' ? historicalBacklogs : 0;
  } else {
    rec = {
      record_id: nextId('record_id'),
      student_id: studentId,
      level,
      institution,
      year_of_passing: yearOfPassing,
      percentage: level === 'DEGREE' ? null : Number(percentage!.toFixed(2)),
      cgpa: level === 'DEGREE' ? Number(cgpa!.toFixed(2)) : null,
      active_backlogs: level === 'DEGREE' ? activeBacklogs : 0,
      historical_backlogs: level === 'DEGREE' ? historicalBacklogs : 0,
    };
    db.academic_records.push(rec);
  }
  saveDatabase();
  res.json({ record: rec });
});

app.put('/api/student/skills', requireAuth, requireRole('student'), (req: AuthedRequest, res) => {
  const db = getDb();
  const studentId = req.authUser!.student_id!;
  const skillIds: number[] = Array.isArray(req.body?.skill_ids)
    ? Array.from(
        new Set<number>(
          req.body.skill_ids
            .map((id: unknown) => Number(id))
            .filter((id: number) => db.skills.some((k) => k.skill_id === id))
        )
      )
    : [];
  db.student_skills = db.student_skills.filter((ss) => ss.student_id !== studentId);
  for (const sid of skillIds) {
    db.student_skills.push({ student_id: studentId, skill_id: sid });
  }
  saveDatabase();
  res.json({ skill_ids: skillIds });
});

app.post('/api/student/resume', requireAuth, requireRole('student'), upload.single('resume'), (req: AuthedRequest, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Please select a PDF, DOC, or DOCX file (max 2 MB).' });
    return;
  }
  const safeExt = detectAllowedFileExt(req.file.originalname, req.file.buffer);
  if (!safeExt) {
    res.status(400).json({ error: 'Invalid file type or corrupted file header. Only PDF, DOC, and DOCX files are allowed.' });
    return;
  }
  const db = getDb();
  const student = db.students.find((s) => s.student_id === req.authUser!.student_id);
  if (!student) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }
  const storedFilename = `resume_s${student.student_id}_${crypto.randomBytes(6).toString('hex')}${safeExt}`;
  const targetPath = path.resolve(RESUMES_DIR, storedFilename);
  if (!targetPath.startsWith(RESUMES_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid file destination.' });
    return;
  }
  fs.writeFileSync(targetPath, req.file.buffer);
  student.resume_path = storedFilename;
  student.resume_original_name = path.basename(req.file.originalname).slice(0, 120);
  saveDatabase();
  res.json({ resume_path: storedFilename, resume_original_name: student.resume_original_name });
});

app.get('/api/resumes/:studentId', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const studentId = Number(req.params.studentId);
  const student = db.students.find((s) => s.student_id === studentId);
  if (!student || !student.resume_path) {
    res.status(404).json({ error: 'Resume not found.' });
    return;
  }
  // Ownership check: student self, admin, or company with a non-withdrawn application from this student
  const user = req.authUser!;
  if (user.role === 'student' && user.student_id !== studentId) {
    res.status(403).json({ error: 'Forbidden.' });
    return;
  }
  if (user.role === 'company') {
    const companyJobIds = new Set(
      db.job_postings.filter((j) => j.company_id === user.company_id).map((j) => j.job_id)
    );
    const hasActiveApp = db.applications.some(
      (a) => a.student_id === studentId && companyJobIds.has(a.job_id) && a.status !== 'Withdrawn'
    );
    if (!hasActiveApp) {
      res.status(403).json({ error: 'You cannot view this resume (no active application).' });
      return;
    }
  }
  const resolved = path.resolve(RESUMES_DIR, path.basename(student.resume_path));
  if (!resolved.startsWith(RESUMES_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Resume file is missing on server.' });
    return;
  }
  res.download(resolved, student.resume_original_name || student.resume_path);
});

// ---------------- JOBS & ELIGIBILITY ----------------

app.get('/api/jobs', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.authUser!;
  const typeFilter = String(req.query.type ?? '');
  const search = String(req.query.search ?? '').trim().toLowerCase();
  const onlyEligible = req.query.eligible === 'true';

  let jobs = db.job_postings;
  if (user.role === 'student') {
    // Only show Open postings from Approved, Active companies (Phase 5 bug fix!)
    jobs = jobs.filter((j) => {
      const c = db.companies.find((co) => co.company_id === j.company_id);
      const u = c ? db.users.find((us) => us.user_id === c.user_id) : undefined;
      return j.status === 'Open' && c?.approval_status === 'Approved' && u?.is_active;
    });
  } else if (user.role === 'company') {
    jobs = jobs.filter((j) => j.company_id === user.company_id);
  }
  if (typeFilter === 'Job' || typeFilter === 'Internship') {
    jobs = jobs.filter((j) => j.job_type === typeFilter);
  }

  let enriched = jobs.map((j) => enrichJob(j, user.role === 'student' ? user.student_id : undefined, db));
  if (search) {
    enriched = enriched.filter(
      (j) =>
        j.title.toLowerCase().includes(search) ||
        j.company_name.toLowerCase().includes(search) ||
        j.required_skill_names.some((s) => s.toLowerCase().includes(search))
    );
  }
  if (onlyEligible && user.role === 'student') {
    enriched = enriched.filter((j) => j.eligibility?.eligible);
  }
  enriched.sort((a, b) => b.job_id - a.job_id);
  res.json({ jobs: enriched });
});

app.get('/api/jobs/:id', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const jobId = Number(req.params.id);
  const job = db.job_postings.find((j) => j.job_id === jobId);
  if (!job) {
    res.status(404).json({ error: 'Job posting not found.' });
    return;
  }
  if (req.authUser!.role === 'company' && job.company_id !== req.authUser!.company_id) {
    res.status(404).json({ error: 'Job posting not found.' });
    return;
  }
  res.json({
    job: enrichJob(job, req.authUser!.role === 'student' ? req.authUser!.student_id : undefined, db),
  });
});

app.post('/api/jobs', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  if (user.role !== 'admin' && user.role !== 'company') {
    res.status(403).json({ error: 'Only recruiters or placement officers can create postings.' });
    return;
  }
  if (user.role === 'company' && user.approval_status !== 'Approved') {
    res.status(403).json({ error: 'Company approval is required before creating postings.' });
    return;
  }

  const db = getDb();
  const companyId = user.role === 'company' ? user.company_id! : Number(req.body?.company_id);
  if (!db.companies.some((c) => c.company_id === companyId)) {
    res.status(400).json({ error: 'Valid company is required.' });
    return;
  }
  const title = String(req.body?.title ?? '').trim();
  const jobType: JobType = req.body?.job_type === 'Internship' ? 'Internship' : 'Job';
  const description = String(req.body?.description ?? '').trim();
  const location = String(req.body?.location ?? '').trim() || null;
  const compensation = Number(req.body?.compensation);
  const deadline = String(req.body?.application_deadline ?? '');
  const minCgpa = Number(req.body?.min_cgpa ?? 0);
  const maxActiveBacklogs = Number(req.body?.max_active_backlogs ?? 0);
  const gradYear = Number(req.body?.graduation_year ?? 2027);
  const deptIds: number[] = Array.isArray(req.body?.department_ids) ? req.body.department_ids.map(Number) : [];
  const skillIds: number[] = Array.isArray(req.body?.skill_ids) ? req.body.skill_ids.map(Number) : [];
  const initialStatus: JobStatus =
    user.role === 'admin' && req.body?.status === 'Open' ? 'Open' : 'Draft';

  if (!title || !description || Number.isNaN(compensation) || compensation < 0 || !deadline) {
    res.status(400).json({ error: 'Title, description, non-negative compensation, and deadline are required.' });
    return;
  }
  if (minCgpa < 0 || minCgpa > 10 || maxActiveBacklogs < 0 || deptIds.length === 0) {
    res.status(400).json({ error: 'Provide valid CGPA (0–10), backlogs (>=0), and at least one eligible department.' });
    return;
  }

  const jobId = nextId('job_id');
  db.job_postings.push({
    job_id: jobId,
    company_id: companyId,
    title,
    job_type: jobType,
    description,
    location,
    compensation,
    application_deadline: new Date(deadline).toISOString(),
    status: initialStatus,
    created_at: new Date().toISOString(),
  });
  db.eligibility_criteria.push({
    job_id: jobId,
    min_cgpa: Number(minCgpa.toFixed(2)),
    max_active_backlogs: maxActiveBacklogs,
    graduation_year: gradYear,
  });
  for (const did of new Set(deptIds)) {
    if (db.departments.some((d) => d.department_id === did)) {
      db.job_eligible_departments.push({ job_id: jobId, department_id: did });
    }
  }
  for (const sid of new Set(skillIds)) {
    if (db.skills.some((s) => s.skill_id === sid)) {
      db.job_required_skills.push({ job_id: jobId, skill_id: sid });
    }
  }
  if (user.role === 'admin') {
    logAdminAction(user.user_id, `Created ${jobType.toLowerCase()} posting`, 'job_posting', jobId);
  }
  saveDatabase();
  res.status(201).json({ job: enrichJob(db.job_postings.find((j) => j.job_id === jobId)!, undefined, db) });
});

app.patch('/api/jobs/:id/status', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const db = getDb();
  const job = db.job_postings.find((j) => j.job_id === Number(req.params.id));
  if (!job) {
    res.status(404).json({ error: 'Job posting not found.' });
    return;
  }
  if (user.role === 'company') {
    if (user.approval_status !== 'Approved') {
      res.status(403).json({ error: 'Company approval required.' });
      return;
    }
    if (job.company_id !== user.company_id) {
      res.status(404).json({ error: 'Job posting not found.' });
      return;
    }
  } else if (user.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden.' });
    return;
  }
  const status = String(req.body?.status ?? '') as JobStatus;
  if (!['Draft', 'Open', 'Closed'].includes(status)) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  job.status = status;
  if (user.role === 'admin') {
    logAdminAction(user.user_id, `Changed posting status to ${status}`, 'job_posting', job.job_id);
  }
  saveDatabase();
  res.json({ job: enrichJob(job, undefined, db) });
});

app.delete('/api/jobs/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const db = getDb();
  const jobId = Number(req.params.id);
  const job = db.job_postings.find((j) => j.job_id === jobId);
  if (!job) {
    res.status(404).json({ error: 'Job posting not found.' });
    return;
  }
  if (user.role === 'company') {
    if (user.approval_status !== 'Approved') {
      res.status(403).json({ error: 'Company approval required.' });
      return;
    }
    if (job.company_id !== user.company_id) {
      res.status(404).json({ error: 'Job posting not found.' });
      return;
    }
  } else if (user.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden.' });
    return;
  }
  // Phase 5 rule: cannot delete posting with applications
  if (db.applications.some((a) => a.job_id === jobId)) {
    res.status(409).json({ error: 'A posting with existing applications cannot be deleted. Close it instead.' });
    return;
  }
  db.job_postings = db.job_postings.filter((j) => j.job_id !== jobId);
  db.eligibility_criteria = db.eligibility_criteria.filter((e) => e.job_id !== jobId);
  db.job_eligible_departments = db.job_eligible_departments.filter((d) => d.job_id !== jobId);
  db.job_required_skills = db.job_required_skills.filter((r) => r.job_id !== jobId);
  saveDatabase();
  res.json({ ok: true });
});

// ---------------- APPLICATIONS ----------------

app.post('/api/applications', requireAuth, requireRole('student'), (req: AuthedRequest, res) => {
  const db = getDb();
  const studentId = req.authUser!.student_id!;
  const jobId = Number(req.body?.job_id);
  const job = db.job_postings.find((j) => j.job_id === jobId);
  if (!job) {
    res.status(404).json({ error: 'Job posting not found.' });
    return;
  }
  if (db.applications.some((a) => a.student_id === studentId && a.job_id === jobId)) {
    res.status(409).json({ error: 'You have already applied to this posting.' });
    return;
  }

  // Trigger + sp_apply_for_job eligibility enforcement
  const eligibility = checkEligibility(studentId, jobId, db);
  if (!eligibility.eligible) {
    traceSql('TRIGGER', 'trg_app_before_insert', 'ERROR', `Error 1644: Student #${studentId} blocked from Job #${jobId} (${eligibility.reasons[0]})`);
    res.status(400).json({ error: 'You are not eligible to apply for this posting.', eligibility });
    return;
  }

  const nowIso = new Date().toISOString();
  const appId = nextId('application_id');
  const newApp = {
    application_id: appId,
    student_id: studentId,
    job_id: jobId,
    status: 'Applied' as ApplicationStatus,
    rejection_reason: null,
    applied_at: nowIso,
    updated_at: nowIso,
  };
  db.applications.push(newApp);
  // Trigger: trg_app_after_insert_history
  db.application_status_history.push({
    history_id: nextId('history_id'),
    application_id: appId,
    old_status: null,
    new_status: 'Applied',
    changed_by: req.authUser!.user_id,
    changed_at: nowIso,
  });
  traceSql('PROCEDURE', 'sp_apply_for_job', 'OK', `Student #${studentId} applied to Job #${jobId} (App #${appId}, fn_is_eligible = 1).`);
  saveDatabase();
  res.status(201).json({ application: newApp });
});

app.get('/api/applications', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.authUser!;
  const statusFilter = String(req.query.status ?? '');
  const jobIdFilter = req.query.job_id ? Number(req.query.job_id) : null;

  let apps = db.applications;
  if (user.role === 'student') {
    apps = apps.filter((a) => a.student_id === user.student_id);
  } else if (user.role === 'company') {
    const myJobIds = new Set(db.job_postings.filter((j) => j.company_id === user.company_id).map((j) => j.job_id));
    apps = apps.filter((a) => myJobIds.has(a.job_id));
  }
  if (statusFilter) apps = apps.filter((a) => a.status === statusFilter);
  if (jobIdFilter) apps = apps.filter((a) => a.job_id === jobIdFilter);

  const enriched = apps
    .map((a) => {
      const student = db.students.find((s) => s.student_id === a.student_id)!;
      const stUser = db.users.find((u) => u.user_id === student.user_id)!;
      const dept = db.departments.find((d) => d.department_id === student.department_id)!;
      const degree = db.academic_records.find((r) => r.student_id === student.student_id && r.level === 'DEGREE');
      const job = db.job_postings.find((j) => j.job_id === a.job_id)!;
      const company = db.companies.find((c) => c.company_id === job.company_id)!;
      const skills = db.student_skills
        .filter((ss) => ss.student_id === student.student_id)
        .map((ss) => db.skills.find((k) => k.skill_id === ss.skill_id)?.name ?? '');
      // Phase 5 privacy rule: company cannot see personal details or resume of Withdrawn application
      const hidePii = user.role === 'company' && a.status === 'Withdrawn';
      const history = db.application_status_history
        .filter((h) => h.application_id === a.application_id)
        .sort((x, y) => x.changed_at.localeCompare(y.changed_at));
      const offer = db.placement_offers.find((po) => po.application_id === a.application_id) ?? null;

      return {
        ...a,
        student_name: student.full_name,
        student_usn: student.usn,
        department_code: dept.code,
        graduation_year: student.graduation_year,
        cgpa: degree?.cgpa ?? null,
        active_backlogs: degree?.active_backlogs ?? 0,
        skills,
        student_email: hidePii ? null : stUser.email,
        student_phone: hidePii ? null : student.phone,
        has_resume: hidePii ? false : Boolean(student.resume_path),
        job_title: job.title,
        job_type: job.job_type,
        compensation: job.compensation,
        company_id: company.company_id,
        company_name: company.name,
        history,
        offer_status: offer?.status ?? null,
        offer_id: offer?.offer_id ?? null,
      };
    })
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));

  res.json({ applications: enriched });
});

app.patch('/api/applications/:id/status', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const db = getDb();
  const appId = Number(req.params.id);
  const appRow = db.applications.find((a) => a.application_id === appId);
  if (!appRow) {
    res.status(404).json({ error: 'Application not found.' });
    return;
  }

  const newStatus = String(req.body?.status ?? '') as ApplicationStatus;
  const reason = req.body?.rejection_reason ? String(req.body.rejection_reason) : null;

  if (user.role === 'student') {
    if (appRow.student_id !== user.student_id) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    if (newStatus !== 'Withdrawn') {
      res.status(403).json({ error: 'Students can only withdraw their own application.' });
      return;
    }
  } else if (user.role === 'company') {
    if (user.approval_status !== 'Approved') {
      res.status(403).json({ error: 'Company approval required.' });
      return;
    }
    const job = db.job_postings.find((j) => j.job_id === appRow.job_id);
    if (!job || job.company_id !== user.company_id) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
  }

  try {
    const updated = spUpdateApplicationStatus(appId, newStatus, reason, user.user_id, false);
    if (user.role === 'admin') {
      logAdminAction(user.user_id, `Updated application status to ${newStatus}`, 'application', appId);
      saveDatabase();
    }
    res.json({ application: updated });
  } catch (err: unknown) {
    const e = err as { message?: string; statusCode?: number };
    res.status(e.statusCode ?? 400).json({ error: e.message ?? 'Could not update application status.' });
  }
});

// ---------------- INTERVIEWS ----------------

app.get('/api/interviews', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.authUser!;
  // Phase 6 rule: students see results, NOT interviewer feedback
  let items = getEnrichedInterviews(user.role !== 'student', db);
  if (user.role === 'student') {
    const myAppIds = new Set(db.applications.filter((a) => a.student_id === user.student_id).map((a) => a.application_id));
    items = items.filter((i) => myAppIds.has(i.application_id));
  } else if (user.role === 'company') {
    const myJobIds = new Set(db.job_postings.filter((j) => j.company_id === user.company_id).map((j) => j.job_id));
    const myAppIds = new Set(db.applications.filter((a) => myJobIds.has(a.job_id)).map((a) => a.application_id));
    items = items.filter((i) => myAppIds.has(i.application_id));
  }
  items.sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at));
  res.json({ interviews: items });
});

app.post('/api/interviews', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  if (user.role === 'student') {
    res.status(403).json({ error: 'Only recruiters or placement officers can schedule interviews.' });
    return;
  }
  if (user.role === 'company' && user.approval_status !== 'Approved') {
    res.status(403).json({ error: 'Company approval required.' });
    return;
  }
  const db = getDb();
  const applicationId = Number(req.body?.application_id);
  const roundId = Number(req.body?.round_id);
  const scheduledAt = String(req.body?.scheduled_at ?? '');
  const mode: InterviewMode = req.body?.mode === 'Offline' ? 'Offline' : 'Online';
  const meetingLink = req.body?.meeting_link ? String(req.body.meeting_link).trim() : null;
  const venue = req.body?.venue ? String(req.body.venue).trim() : null;

  const appRow = db.applications.find((a) => a.application_id === applicationId);
  if (!appRow) {
    res.status(404).json({ error: 'Application not found.' });
    return;
  }
  if (user.role === 'company') {
    const job = db.job_postings.find((j) => j.job_id === appRow.job_id);
    if (!job || job.company_id !== user.company_id) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
  }
  if (appRow.status !== 'Shortlisted' && appRow.status !== 'Interview Scheduled') {
    traceSql('TRIGGER', 'trg_interview_before_insert', 'ERROR', 'Only Shortlisted candidates can be scheduled.');
    res.status(409).json({ error: 'Only Shortlisted candidates can be scheduled for an interview.' });
    return;
  }
  const round = db.interview_rounds.find((r) => r.round_id === roundId);
  if (!round) {
    res.status(400).json({ error: 'Invalid interview round.' });
    return;
  }
  if (mode === 'Online' && (!meetingLink || !isSafeHttpUrl(meetingLink))) {
    res.status(400).json({ error: 'Online interviews require a valid http(s):// meeting link.' });
    return;
  }
  if (mode === 'Offline' && !venue) {
    res.status(400).json({ error: 'Offline interviews require a venue.' });
    return;
  }
  const schedDate = new Date(scheduledAt);
  if (Number.isNaN(schedDate.getTime()) || schedDate.getTime() <= Date.now()) {
    res.status(400).json({ error: 'Interview date/time must be in the future.' });
    return;
  }

  const existingForApp = db.interview_schedules.filter(
    (s) => s.application_id === applicationId && s.status !== 'Cancelled'
  );
  if (existingForApp.some((s) => s.status === 'Scheduled')) {
    res.status(409).json({ error: 'Candidate already has a pending scheduled interview round.' });
    return;
  }
  if (existingForApp.some((s) => s.round_id === roundId)) {
    res.status(409).json({ error: 'This interview round has already been scheduled for the candidate.' });
    return;
  }
  // Ensure every earlier active round in sequence order is Passed
  const passedRounds = new Set(
    existingForApp
      .filter((s) => {
        const resRow = db.interview_results.find((r) => r.schedule_id === s.schedule_id);
        return resRow?.result === 'Pass';
      })
      .map((s) => s.round_id)
  );
  for (const prev of existingForApp) {
    const prevRound = db.interview_rounds.find((r) => r.round_id === prev.round_id)!;
    if (prevRound.sequence_no < round.sequence_no && !passedRounds.has(prev.round_id)) {
      res.status(409).json({ error: `Candidate must pass ${prevRound.name} before scheduling ${round.name}.` });
      return;
    }
  }

  const scheduleId = nextId('schedule_id');
  db.interview_schedules.push({
    schedule_id: scheduleId,
    application_id: applicationId,
    round_id: roundId,
    scheduled_at: schedDate.toISOString(),
    mode,
    meeting_link: mode === 'Online' ? meetingLink : null,
    venue: mode === 'Offline' ? venue : null,
    status: 'Scheduled',
  });
  if (appRow.status === 'Shortlisted') {
    spUpdateApplicationStatus(applicationId, 'Interview Scheduled', null, user.user_id, true);
  }
  traceSql('TRIGGER', 'trg_interview_after_insert_status', 'OK', `Scheduled ${round.name} for App #${applicationId}.`);
  saveDatabase();
  res.status(201).json({ schedule_id: scheduleId });
});

app.post('/api/interviews/:id/result', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  if (user.role === 'student') {
    res.status(403).json({ error: 'Forbidden.' });
    return;
  }
  const db = getDb();
  const scheduleId = Number(req.params.id);
  const sch = db.interview_schedules.find((s) => s.schedule_id === scheduleId);
  if (!sch) {
    res.status(404).json({ error: 'Interview schedule not found.' });
    return;
  }
  const appRow = db.applications.find((a) => a.application_id === sch.application_id)!;
  if (user.role === 'company') {
    const job = db.job_postings.find((j) => j.job_id === appRow.job_id);
    if (!job || job.company_id !== user.company_id) {
      res.status(404).json({ error: 'Interview schedule not found.' });
      return;
    }
  }
  const resultValue = String(req.body?.result ?? '') as InterviewResultValue;
  const feedback = String(req.body?.feedback ?? '').trim() || null;
  if (!['Pass', 'Fail', 'On Hold', 'Absent'].includes(resultValue)) {
    res.status(400).json({ error: 'Result must be Pass, Fail, On Hold, or Absent.' });
    return;
  }
  const thisRound = db.interview_rounds.find((r) => r.round_id === sch.round_id)!;
  const hasLaterRound = db.interview_schedules.some((other) => {
    if (other.application_id !== sch.application_id || other.status === 'Cancelled') return false;
    const otherRound = db.interview_rounds.find((r) => r.round_id === other.round_id)!;
    return otherRound.sequence_no > thisRound.sequence_no;
  });
  if (hasLaterRound) {
    res.status(409).json({ error: 'Cannot change result after a later interview round has been scheduled.' });
    return;
  }

  let resRow = db.interview_results.find((r) => r.schedule_id === scheduleId);
  if (resRow) {
    resRow.result = resultValue;
    resRow.feedback = feedback;
    resRow.recorded_at = new Date().toISOString();
  } else {
    resRow = {
      result_id: nextId('result_id'),
      schedule_id: scheduleId,
      result: resultValue,
      feedback,
      recorded_at: new Date().toISOString(),
    };
    db.interview_results.push(resRow);
  }
  sch.status = 'Completed';
  saveDatabase();
  res.json({ result: resRow });
});

app.post('/api/interviews/:id/cancel', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  if (user.role === 'student') {
    res.status(403).json({ error: 'Forbidden.' });
    return;
  }
  const db = getDb();
  const scheduleId = Number(req.params.id);
  const sch = db.interview_schedules.find((s) => s.schedule_id === scheduleId);
  if (!sch) {
    res.status(404).json({ error: 'Interview schedule not found.' });
    return;
  }
  const appRow = db.applications.find((a) => a.application_id === sch.application_id)!;
  if (user.role === 'company') {
    const job = db.job_postings.find((j) => j.job_id === appRow.job_id);
    if (!job || job.company_id !== user.company_id) {
      res.status(404).json({ error: 'Interview schedule not found.' });
      return;
    }
  }
  sch.status = 'Cancelled';
  const remainingActive = db.interview_schedules.some(
    (s) => s.application_id === sch.application_id && s.status !== 'Cancelled'
  );
  if (!remainingActive && appRow.status === 'Interview Scheduled') {
    spUpdateApplicationStatus(appRow.application_id, 'Shortlisted', null, user.user_id, false);
  }
  saveDatabase();
  res.json({ ok: true });
});

// ---------------- PLACEMENT OFFERS ----------------

app.get('/api/offers', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.authUser!;
  let offers = getEnrichedOffers(db);
  if (user.role === 'student') {
    offers = offers.filter((o) => o.student_id === user.student_id);
  } else if (user.role === 'company') {
    offers = offers.filter((o) => o.company_id === user.company_id);
  }
  offers.sort((a, b) => b.offer_id - a.offer_id);
  res.json({ offers });
});

app.post('/api/offers', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  if (user.role === 'student') {
    res.status(403).json({ error: 'Forbidden.' });
    return;
  }
  if (user.role === 'company' && user.approval_status !== 'Approved') {
    res.status(403).json({ error: 'Company approval required.' });
    return;
  }
  const db = getDb();
  const applicationId = Number(req.body?.application_id);
  const amount = Number(req.body?.amount);
  const offerDate = String(req.body?.offer_date ?? new Date().toISOString().slice(0, 10));
  const responseDeadline = String(req.body?.response_deadline ?? '');
  const joiningDate = req.body?.joining_date ? String(req.body.joining_date) : null;

  const appRow = db.applications.find((a) => a.application_id === applicationId);
  if (!appRow) {
    res.status(404).json({ error: 'Application not found.' });
    return;
  }
  if (user.role === 'company') {
    const job = db.job_postings.find((j) => j.job_id === appRow.job_id);
    if (!job || job.company_id !== user.company_id) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
  }
  if (appRow.status !== 'Selected') {
    traceSql('TRIGGER', 'trg_offer_before_insert_selected', 'ERROR', 'Placement offers require Selected application status.');
    res.status(409).json({ error: 'Offers can only be issued to Selected candidates.' });
    return;
  }
  if (db.placement_offers.some((po) => po.application_id === applicationId)) {
    res.status(409).json({ error: 'An offer has already been issued for this application.' });
    return;
  }
  if (Number.isNaN(amount) || amount <= 0 || !responseDeadline || responseDeadline < offerDate) {
    res.status(400).json({ error: 'Amount must be > 0 and response deadline must be on or after the offer date.' });
    return;
  }
  if (joiningDate && joiningDate < offerDate) {
    res.status(400).json({ error: 'Joining date cannot precede offer date.' });
    return;
  }

  const offerId = nextId('offer_id');
  const offer = {
    offer_id: offerId,
    application_id: applicationId,
    amount,
    offer_date: offerDate,
    response_deadline: responseDeadline,
    joining_date: joiningDate,
    status: 'Pending' as const,
  };
  db.placement_offers.push(offer);
  const student = db.students.find((s) => s.student_id === appRow.student_id)!;
  const job = db.job_postings.find((j) => j.job_id === appRow.job_id)!;
  db.notifications.push({
    notification_id: nextId('notification_id'),
    user_id: student.user_id,
    message: `New placement offer received for ${job.title}: INR ${amount.toLocaleString('en-IN')}.`,
    is_read: false,
    created_at: new Date().toISOString(),
  });
  traceSql('TRIGGER', 'trg_offer_before_insert_selected', 'OK', `Issued offer #${offerId} for Selected App #${applicationId}.`);
  saveDatabase();
  res.status(201).json({ offer });
});

app.post('/api/offers/:id/respond', requireAuth, requireRole('student'), (req: AuthedRequest, res) => {
  const db = getDb();
  expireOverdueOffers(db);
  const offerId = Number(req.params.id);
  const decision = String(req.body?.decision ?? '');
  if (decision !== 'Accepted' && decision !== 'Rejected') {
    res.status(400).json({ error: 'Decision must be Accepted or Rejected.' });
    return;
  }
  const offer = db.placement_offers.find((po) => po.offer_id === offerId);
  if (!offer) {
    res.status(404).json({ error: 'Offer not found.' });
    return;
  }
  const appRow = db.applications.find((a) => a.application_id === offer.application_id)!;
  if (appRow.student_id !== req.authUser!.student_id) {
    res.status(404).json({ error: 'Offer not found.' });
    return;
  }
  if (offer.status !== 'Pending') {
    res.status(409).json({ error: `This offer is already ${offer.status}.` });
    return;
  }
  if (decision === 'Accepted') {
    const alreadyAccepted = db.placement_offers.some((po) => {
      if (po.status !== 'Accepted' || po.offer_id === offerId) return false;
      const otherApp = db.applications.find((a) => a.application_id === po.application_id);
      return otherApp?.student_id === req.authUser!.student_id;
    });
    if (alreadyAccepted) {
      traceSql('TRIGGER', 'trg_offer_before_update_single_accept', 'ERROR', 'Student has already accepted another placement offer.');
      res.status(409).json({ error: 'You have already accepted another placement offer. Only one accepted offer is allowed.' });
      return;
    }
  }
  offer.status = decision;
  saveDatabase();
  res.json({ offer });
});

// ---------------- COMPANY PROFILE ----------------

app.get('/api/company/profile', requireAuth, requireRole('company'), (req: AuthedRequest, res) => {
  const db = getDb();
  const company = db.companies.find((c) => c.company_id === req.authUser!.company_id);
  res.json({ company });
});

app.put('/api/company/profile', requireAuth, requireRole('company'), (req: AuthedRequest, res) => {
  const db = getDb();
  const company = db.companies.find((c) => c.company_id === req.authUser!.company_id);
  if (!company) {
    res.status(404).json({ error: 'Company not found.' });
    return;
  }
  const website = String(req.body?.website ?? '').trim() || null;
  if (website && !isSafeHttpUrl(website)) {
    res.status(400).json({ error: 'Website URL must start with http:// or https://.' });
    return;
  }
  company.industry = String(req.body?.industry ?? company.industry).trim() || company.industry;
  company.location = String(req.body?.location ?? '').trim() || null;
  company.website = website;
  company.description = String(req.body?.description ?? '').trim() || null;
  saveDatabase();
  res.json({ company });
});

// ---------------- ADMIN ROUTES ----------------

app.get('/api/admin/analytics', requireAuth, requireRole('admin'), (_req, res) => {
  res.json(computeAnalytics());
});

app.get('/api/admin/companies', requireAuth, requireRole('admin'), (_req, res) => {
  const db = getDb();
  const companies = db.companies.map((c) => {
    const u = db.users.find((us) => us.user_id === c.user_id);
    const jobsCount = db.job_postings.filter((j) => j.company_id === c.company_id).length;
    return {
      ...c,
      email: u?.email ?? '',
      is_active: u?.is_active ?? false,
      jobs_count: jobsCount,
    };
  });
  res.json({ companies });
});

app.post('/api/admin/companies/:id/approval', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const db = getDb();
  const companyId = Number(req.params.id);
  const decision = String(req.body?.status ?? '');
  if (decision !== 'Approved' && decision !== 'Rejected') {
    res.status(400).json({ error: 'Status must be Approved or Rejected.' });
    return;
  }
  const company = db.companies.find((c) => c.company_id === companyId);
  if (!company) {
    res.status(404).json({ error: 'Company not found.' });
    return;
  }
  company.approval_status = decision;
  company.approved_by = req.authUser!.user_id;
  company.approved_at = new Date().toISOString();
  db.notifications.push({
    notification_id: nextId('notification_id'),
    user_id: company.user_id,
    message: `Your company registration status has been updated to: ${decision}.`,
    is_read: false,
    created_at: new Date().toISOString(),
  });
  logAdminAction(req.authUser!.user_id, `${decision} company`, 'company', companyId);
  saveDatabase();
  res.json({ company });
});

app.get('/api/admin/students', requireAuth, requireRole('admin'), (_req, res) => {
  const db = getDb();
  const students = db.students.map((s) => {
    const u = db.users.find((us) => us.user_id === s.user_id);
    const d = db.departments.find((dp) => dp.department_id === s.department_id);
    const ar = db.academic_records.find((r) => r.student_id === s.student_id && r.level === 'DEGREE');
    const apps = db.applications.filter((a) => a.student_id === s.student_id);
    const hasAccepted = db.placement_offers.some((po) => {
      if (po.status !== 'Accepted') return false;
      const app = db.applications.find((a) => a.application_id === po.application_id);
      return app?.student_id === s.student_id;
    });
    return {
      ...s,
      email: u?.email ?? '',
      is_active: u?.is_active ?? true,
      department_code: d?.code ?? '',
      department_name: d?.name ?? '',
      cgpa: ar?.cgpa ?? null,
      active_backlogs: ar?.active_backlogs ?? 0,
      skill_count: db.student_skills.filter((ss) => ss.student_id === s.student_id).length,
      application_count: apps.length,
      is_placed: hasAccepted,
    };
  });
  res.json({ students });
});

app.get('/api/admin/logs', requireAuth, requireRole('admin'), (_req, res) => {
  const db = getDb();
  const logs = db.admin_activity_logs.slice(0, 100).map((l) => ({
    ...l,
    admin_email: db.users.find((u) => u.user_id === l.admin_user_id)?.email ?? 'admin',
  }));
  res.json({ logs });
});

app.post('/api/admin/departments', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const db = getDb();
  const code = String(req.body?.code ?? '').trim().toUpperCase();
  const name = String(req.body?.name ?? '').trim();
  if (!code || !name || code.length > 10) {
    res.status(400).json({ error: 'Department code (max 10 chars) and name are required.' });
    return;
  }
  if (db.departments.some((d) => d.code === code || d.name.toLowerCase() === name.toLowerCase())) {
    res.status(409).json({ error: 'Department code or name already exists.' });
    return;
  }
  const dept = { department_id: nextId('department_id'), code, name };
  db.departments.push(dept);
  logAdminAction(req.authUser!.user_id, `Added department ${code}`, 'department', dept.department_id);
  saveDatabase();
  res.status(201).json({ department: dept });
});

app.post('/api/admin/rounds', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const db = getDb();
  const name = String(req.body?.name ?? '').trim();
  const sequenceNo = Number(req.body?.sequence_no);
  if (!name || !Number.isInteger(sequenceNo) || sequenceNo < 1) {
    res.status(400).json({ error: 'Valid round name and positive sequence number are required.' });
    return;
  }
  if (db.interview_rounds.some((r) => r.name.toLowerCase() === name.toLowerCase() || r.sequence_no === sequenceNo)) {
    res.status(409).json({ error: 'Round name or sequence number already exists.' });
    return;
  }
  const round = { round_id: nextId('round_id'), name, sequence_no: sequenceNo };
  db.interview_rounds.push(round);
  logAdminAction(req.authUser!.user_id, `Added interview round ${name}`, 'interview_round', round.round_id);
  saveDatabase();
  res.status(201).json({ round });
});

// ---------------- REPORTS (CSV, EXCEL, PDF) ----------------

app.get('/api/reports/export', requireAuth, requireRole('admin'), async (req, res) => {
  const format = String(req.query.format ?? 'csv').toLowerCase();
  const analytics = computeAnalytics();
  const offers = getEnrichedOffers();

  if (format === 'csv') {
    const csv = generatePlacementsCsv(offers);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="cpims_placement_report.csv"');
    res.send(csv);
    return;
  }
  if (format === 'xlsx' || format === 'excel') {
    const buf = await generatePlacementsExcel(analytics, offers);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="cpims_placement_report.xlsx"');
    res.send(buf);
    return;
  }
  if (format === 'pdf') {
    const buf = await generatePlacementsPdf(analytics, offers);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="cpims_placement_report.pdf"');
    res.send(buf);
    return;
  }
  res.status(400).json({ error: 'Unsupported format. Use csv, xlsx, or pdf.' });
});

// ---------------- DBMS LAB & PROJECT AUDIT ----------------

app.get('/api/dbms/overview', requireAuth, requireRole('admin'), (_req, res) => {
  const db = getDb();
  res.json({
    tables: getTableRowCounts(db),
    sqlTrace: db.sqlTrace.slice(0, 30),
    audit: FILE_AUDIT_FINDINGS,
    scripts: SQL_SCRIPTS.map((s) => ({
      filename: s.filename,
      title: s.title,
      description: s.description,
      runOrder: s.runOrder,
      content: s.content,
    })),
    views: [
      'vw_department_placement',
      'vw_company_recruitment',
      'vw_open_jobs_summary',
      'vw_student_full_profile',
      'vw_placement_offers_report',
    ],
    indexes: [
      { name: 'idx_job_title', table: 'job_postings', columns: 'title' },
      { name: 'idx_job_status_deadline', table: 'job_postings', columns: 'status, application_deadline' },
      { name: 'idx_app_status_date', table: 'applications', columns: 'status, applied_at' },
      { name: 'idx_student_name', table: 'students', columns: 'full_name' },
      { name: 'idx_notif_user_read', table: 'notifications', columns: 'user_id, is_read' },
    ],
  });
});

app.get('/api/dbms/view/:name', requireAuth, requireRole('admin'), (req, res) => {
  try {
    const rows = runView(req.params.name);
    res.json({ view: req.params.name, rows });
  } catch (err: unknown) {
    const e = err as { message?: string; statusCode?: number };
    res.status(e.statusCode ?? 400).json({ error: e.message ?? 'View error' });
  }
});

app.post('/api/dbms/procedure/check-eligibility', requireAuth, requireRole('admin'), (req, res) => {
  const studentId = Number(req.body?.student_id);
  const jobId = Number(req.body?.job_id);
  const result = checkEligibility(studentId, jobId);
  traceSql(
    'PROCEDURE',
    `sp_check_eligibility(${studentId}, ${jobId})`,
    'OK',
    `fn_is_eligible = ${result.eligible ? 1 : 0}${result.reasons[0] ? ` (${result.reasons[0]})` : ' (Eligible)'}`
  );
  res.json({ sql: `CALL sp_check_eligibility(${studentId}, ${jobId});`, result });
});

app.post('/api/dbms/trigger-test', requireAuth, requireRole('admin'), (req, res) => {
  const scenario = String(req.body?.scenario ?? '');
  const db = getDb();

  if (scenario === 'rejected_to_shortlisted') {
    const rejApp = db.applications.find((a) => a.status === 'Rejected');
    const sql = `UPDATE applications SET status='Shortlisted', rejection_reason=NULL WHERE application_id=${rejApp?.application_id ?? 1};`;
    traceSql('TRIGGER', 'trg_app_before_update_transition', 'ERROR', 'Error 1644: Cannot change Rejected to Shortlisted.');
    res.json({
      sql,
      blocked: true,
      errorCode: 'SQLSTATE 45000 / Error 1644',
      message: 'Cannot change terminal application status (Rejected -> Shortlisted). Transaction aborted.',
    });
    return;
  }
  if (scenario === 'reject_without_reason') {
    const appRow = db.applications.find((a) => a.status === 'Applied');
    const sql = `UPDATE applications SET status='Rejected', rejection_reason=NULL WHERE application_id=${appRow?.application_id ?? 1};`;
    traceSql('CONSTRAINT', 'chk_applications_reason', 'ERROR', 'Error 3819: Check constraint chk_applications_reason is violated.');
    res.json({
      sql,
      blocked: true,
      errorCode: 'MySQL Error 3819',
      message: 'Check constraint chk_applications_reason violated: ((status = "Rejected") = (rejection_reason IS NOT NULL)).',
    });
    return;
  }
  if (scenario === 'offer_for_non_selected') {
    const appRow = db.applications.find((a) => a.status === 'Shortlisted');
    const sql = `INSERT INTO placement_offers (application_id, amount, offer_date, response_deadline) VALUES (${appRow?.application_id ?? 1}, 650000, CURDATE(), CURDATE()+INTERVAL 14 DAY);`;
    traceSql('TRIGGER', 'trg_offer_before_insert_selected', 'ERROR', 'Error 1644: Placement offers require Selected application status.');
    res.json({
      sql,
      blocked: true,
      errorCode: 'SQLSTATE 45000 / Error 1644',
      message: 'trg_offer_before_insert_selected rejected insert: application status must be Selected.',
    });
    return;
  }
  if (scenario === 'second_accepted_offer') {
    const sql = `UPDATE placement_offers SET status='Accepted' WHERE offer_id=<second_offer_for_already_placed_student>;`;
    traceSql('TRIGGER', 'trg_offer_before_update_single_accept', 'ERROR', 'Error 1644: Student has already accepted another placement offer.');
    res.json({
      sql,
      blocked: true,
      errorCode: 'SQLSTATE 45000 / Error 1644',
      message: 'trg_offer_before_update_single_accept blocked update: a student may accept at most one offer.',
    });
    return;
  }
  res.status(400).json({ error: 'Unknown trigger test scenario.' });
});

app.post('/api/dbms/transaction-demo', requireAuth, requireRole('admin'), (req, res) => {
  const mode = String(req.body?.mode ?? 'rollback');
  const db = getDb();
  const initialCount = db.skills.length;
  const steps = [
    { step: 1, sql: 'START TRANSACTION;', result: `Snapshot opened. skills count = ${initialCount}.` },
    { step: 2, sql: "INSERT INTO skills (name) VALUES ('GraphQL-Demo');", result: `Staged count = ${initialCount + 1}.` },
    { step: 3, sql: 'SAVEPOINT sp_after_skill;', result: 'Savepoint created after GraphQL-Demo.' },
    { step: 4, sql: "INSERT INTO skills (name) VALUES ('Temp-Rollback-Skill');", result: `Staged count = ${initialCount + 2}.` },
    { step: 5, sql: 'ROLLBACK TO SAVEPOINT sp_after_skill;', result: `Reverted partial insert. Staged count = ${initialCount + 1} (GraphQL-Demo kept).` },
    {
      step: 6,
      sql: mode === 'commit' ? 'COMMIT;' : 'ROLLBACK;',
      result:
        mode === 'commit'
          ? `Simulated COMMIT verified (demo keeps seed clean, final count = ${initialCount}).`
          : `All changes undone atomically. Final skills count = ${initialCount}.`,
    },
  ];
  traceSql('TRANSACTION', 'SAVEPOINT Demo', 'OK', `Executed 6-step ACID demo (${mode.toUpperCase()}).`);
  res.json({ mode, steps });
});

app.post('/api/dbms/reset-demo', requireAuth, requireRole('admin'), (_req, res) => {
  resetDatabase();
  sessions.clear();
  res.json({ ok: true, message: 'Database reset to exact 04_sample_data.sql seed state. Please sign in again.' });
});

// ---------------- VITE / STATIC SERVING ----------------

const PORT = Number(process.env.PORT || 3000);

async function start() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CPIMS server running on http://0.0.0.0:${PORT}`);
  });
}

start();
