export type UserRole = 'student' | 'admin' | 'company';
export type AcademicLevel = '10TH' | '12TH' | 'DIPLOMA' | 'DEGREE';
export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';
export type JobType = 'Job' | 'Internship';
export type JobStatus = 'Draft' | 'Open' | 'Closed';
export type ApplicationStatus =
  | 'Applied'
  | 'Under Review'
  | 'Shortlisted'
  | 'Interview Scheduled'
  | 'Selected'
  | 'Rejected'
  | 'Withdrawn';
export type InterviewMode = 'Online' | 'Offline';
export type InterviewScheduleStatus = 'Scheduled' | 'Completed' | 'Cancelled';
export type InterviewResultValue = 'Pass' | 'Fail' | 'On Hold' | 'Absent';
export type OfferStatus = 'Pending' | 'Accepted' | 'Rejected' | 'Expired';

export interface Department {
  department_id: number;
  code: string;
  name: string;
}

export interface User {
  user_id: number;
  email: string;
  password_hash: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface SafeUser {
  user_id: number;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  name: string;
  student_id?: number;
  company_id?: number;
  approval_status?: ApprovalStatus;
  department_id?: number;
  usn?: string;
}

export interface Student {
  student_id: number;
  user_id: number;
  department_id: number;
  usn: string;
  full_name: string;
  phone: string | null;
  graduation_year: number;
  resume_path: string | null;
  resume_original_name?: string | null;
}

export interface AcademicRecord {
  record_id: number;
  student_id: number;
  level: AcademicLevel;
  institution: string;
  year_of_passing: number | null;
  percentage: number | null;
  cgpa: number | null;
  active_backlogs: number;
  historical_backlogs: number;
}

export interface Company {
  company_id: number;
  user_id: number;
  name: string;
  industry: string;
  website: string | null;
  location: string | null;
  description: string | null;
  approval_status: ApprovalStatus;
  approved_by: number | null;
  approved_at: string | null;
}

export interface JobPosting {
  job_id: number;
  company_id: number;
  title: string;
  job_type: JobType;
  description: string;
  location: string | null;
  compensation: number;
  application_deadline: string;
  status: JobStatus;
  created_at: string;
}

export interface EligibilityCriteria {
  job_id: number;
  min_cgpa: number;
  max_active_backlogs: number;
  graduation_year: number;
}

export interface JobEligibleDepartment {
  job_id: number;
  department_id: number;
}

export interface Skill {
  skill_id: number;
  name: string;
}

export interface StudentSkill {
  student_id: number;
  skill_id: number;
}

export interface JobRequiredSkill {
  job_id: number;
  skill_id: number;
}

export interface Application {
  application_id: number;
  student_id: number;
  job_id: number;
  status: ApplicationStatus;
  rejection_reason: string | null;
  applied_at: string;
  updated_at: string;
}

export interface ApplicationStatusHistory {
  history_id: number;
  application_id: number;
  old_status: string | null;
  new_status: string;
  changed_by: number | null;
  changed_at: string;
}

export interface InterviewRound {
  round_id: number;
  name: string;
  sequence_no: number;
}

export interface InterviewSchedule {
  schedule_id: number;
  application_id: number;
  round_id: number;
  scheduled_at: string;
  mode: InterviewMode;
  meeting_link: string | null;
  venue: string | null;
  status: InterviewScheduleStatus;
}

export interface InterviewResult {
  result_id: number;
  schedule_id: number;
  result: InterviewResultValue;
  feedback: string | null;
  recorded_at: string;
}

export interface PlacementOffer {
  offer_id: number;
  application_id: number;
  amount: number;
  offer_date: string;
  response_deadline: string;
  joining_date: string | null;
  status: OfferStatus;
}

export interface Notification {
  notification_id: number;
  user_id: number;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface AdminActivityLog {
  log_id: number;
  admin_user_id: number;
  action: string;
  entity_type: string;
  entity_id: number | null;
  created_at: string;
}

export interface EligibilityCheckItem {
  rule: string;
  passed: boolean;
  expected: string;
  actual: string;
  message: string;
}

export interface EligibilityResult {
  eligible: boolean;
  reasons: string[];
  missingSkills: string[];
  checks: EligibilityCheckItem[];
}

export interface SqlTraceItem {
  id: number;
  timestamp: string;
  objectType: 'PROCEDURE' | 'FUNCTION' | 'TRIGGER' | 'VIEW' | 'TRANSACTION' | 'CONSTRAINT' | 'QUERY';
  objectName: string;
  status: 'OK' | 'ERROR';
  detail: string;
}

export interface EnrichedJob extends JobPosting {
  company_name: string;
  company_industry: string;
  company_approval_status: ApprovalStatus;
  company_is_active: boolean;
  criteria: EligibilityCriteria | null;
  eligible_department_ids: number[];
  eligible_department_codes: string[];
  required_skill_ids: number[];
  required_skill_names: string[];
  application_count: number;
  my_application_id?: number | null;
  my_application_status?: ApplicationStatus | null;
  eligibility?: EligibilityResult | null;
}

export interface EnrichedInterview extends InterviewSchedule {
  round_name: string;
  sequence_no: number;
  result: InterviewResult | null;
  student_name?: string;
  student_usn?: string;
  job_title?: string;
  company_name?: string;
  job_type?: JobType;
  application_status?: ApplicationStatus;
}

export interface EnrichedOffer extends PlacementOffer {
  application_id: number;
  student_id: number;
  student_name: string;
  student_usn: string;
  department_code: string;
  job_id: number;
  job_title: string;
  job_type: JobType;
  company_id: number;
  company_name: string;
}

export interface AnalyticsSummary {
  totalStudents: number;
  totalCompanies: number;
  approvedCompanies: number;
  pendingCompanies: number;
  totalJobs: number;
  openJobs: number;
  totalInternships: number;
  openInternships: number;
  totalApplications: number;
  shortlistedCount: number;
  selectedCount: number;
  totalPlacedStudents: number;
  placementPercentage: number;
  averagePackage: number;
  highestPackage: number;
  acceptedJobOffers: number;
  acceptedInternshipOffers: number;
  departmentStats: Array<{
    department_id: number;
    code: string;
    name: string;
    total_students: number;
    placed_students: number;
    placement_pct: number;
    avg_ctc: number;
  }>;
  companyStats: Array<{
    company_id: number;
    name: string;
    industry: string;
    approval_status: ApprovalStatus;
    total_postings: number;
    total_applications: number;
    selected_count: number;
    accepted_offers: number;
  }>;
  statusDistribution: Array<{ status: ApplicationStatus; count: number }>;
  monthlyTrends: Array<{ month: string; applications: number; selected: number; offers: number }>;
}

export interface FileAuditFinding {
  file: string;
  category: 'SQL Schema' | 'Seed Data' | 'Indexes' | 'Documentation' | 'Missing Artifact';
  status: 'Verified' | 'Warning' | 'Duplicate' | 'Missing';
  note: string;
}

export interface SqlScriptArtifact {
  filename: string;
  title: string;
  description: string;
  runOrder: number;
  content: string;
}
