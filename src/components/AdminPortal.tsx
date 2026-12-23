import { Download, FileSpreadsheet, FileText, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiDownload, apiFetch } from '../api.ts';
import type {
  AnalyticsSummary,
  Department,
  EnrichedInterview,
  EnrichedJob,
  EnrichedOffer,
  InterviewRound,
} from '../../shared/types.ts';
import { AnimatedNumber, RadialGauge } from './AnimatedNumber.tsx';
import {
  CompanyRecruitmentChart,
  DepartmentCtcChart,
  DepartmentPlacementChart,
  MonthlyTrendChart,
  StatusDistributionChart,
} from './Charts.tsx';
import { formatCompensation, formatDate, formatDateTime, formatInr, statusTextColor } from './Formatters.ts';
import { PipelineLogistics } from './PipelineLogistics.tsx';

interface AdminCompanyRow {
  company_id: number;
  name: string;
  email: string;
  industry: string;
  location: string | null;
  approval_status: string;
  is_active: boolean;
  jobs_count: number;
}

interface AdminStudentRow {
  student_id: number;
  usn: string;
  full_name: string;
  email: string;
  department_code: string;
  graduation_year: number;
  cgpa: number | null;
  active_backlogs: number;
  skill_count: number;
  application_count: number;
  is_placed: boolean;
}

interface AdminAppRow {
  application_id: number;
  student_name: string;
  student_usn: string;
  department_code: string;
  company_name: string;
  job_title: string;
  job_type: 'Job' | 'Internship';
  status: string;
  applied_at: string;
}

interface LogRow {
  log_id: number;
  admin_email: string;
  action: string;
  entity_type: string;
  entity_id: number | null;
  created_at: string;
}

interface Props {
  activeSection: string;
}

export function AdminPortal({ activeSection }: Props) {
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [companies, setCompanies] = useState<AdminCompanyRow[]>([]);
  const [students, setStudents] = useState<AdminStudentRow[]>([]);
  const [jobs, setJobs] = useState<EnrichedJob[]>([]);
  const [apps, setApps] = useState<AdminAppRow[]>([]);
  const [interviews, setInterviews] = useState<EnrichedInterview[]>([]);
  const [offers, setOffers] = useState<EnrichedOffer[]>([]);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [rounds, setRounds] = useState<InterviewRound[]>([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [appStatusFilter, setAppStatusFilter] = useState('All');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [deptCode, setDeptCode] = useState('');
  const [deptName, setDeptName] = useState('');
  const [roundName, setRoundName] = useState('');
  const [roundSeq, setRoundSeq] = useState('6');

  async function loadAll() {
    try {
      const [aRes, cRes, sRes, jRes, appRes, intRes, offRes, lRes, lk] = await Promise.all([
        apiFetch<AnalyticsSummary>('/api/admin/analytics'),
        apiFetch<{ companies: AdminCompanyRow[] }>('/api/admin/companies'),
        apiFetch<{ students: AdminStudentRow[] }>('/api/admin/students'),
        apiFetch<{ jobs: EnrichedJob[] }>('/api/jobs'),
        apiFetch<{ applications: AdminAppRow[] }>('/api/applications'),
        apiFetch<{ interviews: EnrichedInterview[] }>('/api/interviews'),
        apiFetch<{ offers: EnrichedOffer[] }>('/api/offers'),
        apiFetch<{ logs: LogRow[] }>('/api/admin/logs'),
        apiFetch<{ departments: Department[]; interviewRounds: InterviewRound[] }>('/api/lookups'),
      ]);
      setAnalytics(aRes);
      setCompanies(cRes.companies);
      setStudents(sRes.students);
      setJobs(jRes.jobs);
      setApps(appRes.applications);
      setInterviews(intRes.interviews);
      setOffers(offRes.offers);
      setLogs(lRes.logs);
      setDepartments(lk.departments);
      setRounds(lk.interviewRounds);
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Failed to load admin data.' });
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function decideCompany(companyId: number, status: 'Approved' | 'Rejected') {
    setMsg(null);
    try {
      await apiFetch(`/api/admin/companies/${companyId}/approval`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      setMsg({ kind: 'ok', text: `Company ${status.toLowerCase()} and logged to admin_activity_logs.` });
      loadAll();
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Action failed.' });
    }
  }

  async function addDepartment(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await apiFetch('/api/admin/departments', {
        method: 'POST',
        body: JSON.stringify({ code: deptCode, name: deptName }),
      });
      setDeptCode('');
      setDeptName('');
      setMsg({ kind: 'ok', text: 'Department added.' });
      loadAll();
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Could not add department.' });
    }
  }

  async function addRound(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await apiFetch('/api/admin/rounds', {
        method: 'POST',
        body: JSON.stringify({ name: roundName, sequence_no: Number(roundSeq) }),
      });
      setRoundName('');
      setMsg({ kind: 'ok', text: 'Interview round added.' });
      loadAll();
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Could not add round.' });
    }
  }

  async function exportReport(format: 'csv' | 'xlsx' | 'pdf') {
    setMsg(null);
    try {
      await apiDownload(`/api/reports/export?format=${format}`, `cpims_placement_report.${format}`);
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Export failed.' });
    }
  }

  const filteredStudents = students.filter((s) => {
    if (deptFilter !== 'All' && s.department_code !== deptFilter) return false;
    if (studentSearch) {
      const q = studentSearch.toLowerCase();
      return s.full_name.toLowerCase().includes(q) || s.usn.toLowerCase().includes(q) || s.email.toLowerCase().includes(q);
    }
    return true;
  });

  const filteredApps = apps.filter((a) => appStatusFilter === 'All' || a.status === appStatusFilter);

  return (
    <div className="space-y-6">
      {msg && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
            msg.kind === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <span>{msg.text}</span>
          <button onClick={() => setMsg(null)} className="ml-4 cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* ANALYTICS OVERVIEW */}
      {activeSection === 'overview' && analytics && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Placement Analytics &amp; Reports</h2>
              <p className="text-xs text-slate-500">
                CTC figures include accepted Job offers only; monthly internship stipends are tracked separately.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => exportReport('csv')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
              <button
                onClick={() => exportReport('xlsx')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
              </button>
              <button
                onClick={() => exportReport('pdf')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-800 px-3 py-2 text-xs font-medium text-white hover:bg-blue-900 cursor-pointer whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" /> PDF Report
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">Students</div>
              <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                <AnimatedNumber value={analytics.totalStudents} />
              </div>
              <div className="mt-1 text-xs text-slate-500">{analytics.totalPlacedStudents} placed ({analytics.placementPercentage}%)</div>
            </div>
            <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">Companies</div>
              <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                <AnimatedNumber value={analytics.totalCompanies} />
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {analytics.approvedCompanies} approved · {analytics.pendingCompanies} pending
              </div>
            </div>
            <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">Postings</div>
              <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                <AnimatedNumber value={analytics.totalJobs + analytics.totalInternships} />
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {analytics.totalJobs} jobs · {analytics.totalInternships} internships
              </div>
            </div>
            <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">Applications</div>
              <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                <AnimatedNumber value={analytics.totalApplications} />
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {analytics.shortlistedCount} shortlisted · {analytics.selectedCount} selected
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-slate-500">Placement Percentage</div>
                <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
                  <AnimatedNumber value={analytics.placementPercentage} decimals={1} suffix="%" />
                </div>
                <div className="mt-1 text-xs text-slate-500">Accepted offers / total students</div>
              </div>
              <RadialGauge
                percentage={analytics.placementPercentage}
                size={84}
                strokeWidth={8}
                color="#059669"
              />
            </div>
            <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-center">
              <div className="text-xs font-medium text-slate-500">Average Job CTC</div>
              <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                <AnimatedNumber value={analytics.averagePackage} formatter={formatInr} />
              </div>
              <div className="mt-1 text-xs text-slate-500">{analytics.acceptedJobOffers} accepted full-time offer(s)</div>
            </div>
            <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-center">
              <div className="text-xs font-medium text-slate-500">Highest Job CTC</div>
              <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-blue-800">
                <AnimatedNumber value={analytics.highestPackage} formatter={formatInr} />
              </div>
              <div className="mt-1 text-xs text-slate-500">{analytics.acceptedInternshipOffers} accepted internship(s)</div>
            </div>
          </div>

          <PipelineLogistics
            title="Campus Recruitment Pipeline Logistics"
            subtitle="End-to-end conversion flow across all active student applications and placement offers"
            stages={[
              {
                label: 'Applied',
                count: analytics.statusDistribution.find((s) => s.status === 'Applied')?.count ?? 0,
                accent: 'text-blue-700',
                barColor: 'bg-blue-600',
                description: 'Initial intake',
              },
              {
                label: 'Under Review',
                count: analytics.statusDistribution.find((s) => s.status === 'Under Review')?.count ?? 0,
                accent: 'text-sky-700',
                barColor: 'bg-sky-500',
                description: 'Recruiter screen',
              },
              {
                label: 'Shortlisted',
                count: analytics.statusDistribution.find((s) => s.status === 'Shortlisted')?.count ?? 0,
                accent: 'text-amber-700',
                barColor: 'bg-amber-500',
                description: 'Eligible pool',
              },
              {
                label: 'Interviewing',
                count: analytics.statusDistribution.find((s) => s.status === 'Interview Scheduled')?.count ?? 0,
                accent: 'text-blue-900',
                barColor: 'bg-blue-900',
                description: 'Scheduled rounds',
              },
              {
                label: 'Selected',
                count: analytics.statusDistribution.find((s) => s.status === 'Selected')?.count ?? 0,
                accent: 'text-emerald-700',
                barColor: 'bg-emerald-600',
                description: 'Round cleared',
              },
              {
                label: 'Placed',
                count: analytics.totalPlacedStudents,
                accent: 'text-emerald-800',
                barColor: 'bg-emerald-700',
                description: `${analytics.placementPercentage}% of batch`,
              },
            ]}
          />

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Department-Wise Placement</h3>
              <DepartmentPlacementChart data={analytics.departmentStats} />
            </div>
            <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Application Status Distribution</h3>
              <StatusDistributionChart data={analytics.statusDistribution} />
            </div>
            <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Company-Wise Recruitment</h3>
              <CompanyRecruitmentChart data={analytics.companyStats} />
            </div>
            <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Monthly Placement Trends</h3>
              <MonthlyTrendChart data={analytics.monthlyTrends} />
            </div>
          </div>

          <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5">
            <div className="mb-3">
              <h3 className="text-sm font-semibold text-slate-900">Department Placement Rate vs Average Job CTC (LPA)</h3>
              <p className="text-xs text-slate-500">Dual-axis comparison of placement percentage and accepted full-time compensation per department.</p>
            </div>
            <DepartmentCtcChart data={analytics.departmentStats} />
          </div>
        </div>
      )}

      {/* COMPANIES APPROVAL */}
      {activeSection === 'companies' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Company Registrations &amp; Approvals</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Company</th>
                  <th className="px-5 py-3">Industry</th>
                  <th className="px-5 py-3">Postings</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {companies.map((c) => (
                  <tr key={c.company_id}>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900">{c.name}</div>
                      <div className="font-mono text-xs text-slate-500">{c.email}</div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">{c.industry} · {c.location ?? '—'}</td>
                    <td className="px-5 py-3.5 font-mono text-xs tabular-nums">{c.jobs_count}</td>
                    <td className={`px-5 py-3.5 text-xs ${statusTextColor(c.approval_status)}`}>{c.approval_status}</td>
                    <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                      {c.approval_status !== 'Approved' && (
                        <button
                          onClick={() => decideCompany(c.company_id, 'Approved')}
                          className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 cursor-pointer"
                        >
                          Approve
                        </button>
                      )}
                      {c.approval_status !== 'Rejected' && (
                        <button
                          onClick={() => decideCompany(c.company_id, 'Rejected')}
                          className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-red-300 hover:text-red-700 cursor-pointer"
                        >
                          Reject
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STUDENTS */}
      {activeSection === 'students' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 bg-white border border-slate-200 rounded-xl p-4">
            <input
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              placeholder="Search name, USN, or email..."
              className="flex-1 min-w-[220px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
              <option value="All">All departments</option>
              {departments.map((d) => <option key={d.department_id} value={d.code}>{d.code}</option>)}
            </select>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-medium text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Student</th>
                    <th className="px-5 py-3">Dept</th>
                    <th className="px-5 py-3">Year</th>
                    <th className="px-5 py-3">CGPA / Backlogs</th>
                    <th className="px-5 py-3">Skills</th>
                    <th className="px-5 py-3">Apps</th>
                    <th className="px-5 py-3">Placement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((s) => (
                    <tr key={s.student_id}>
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900">{s.full_name}</div>
                        <div className="font-mono text-xs text-slate-500">{s.usn} · {s.email}</div>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-700">{s.department_code}</td>
                      <td className="px-5 py-3 font-mono text-xs tabular-nums">{s.graduation_year}</td>
                      <td className="px-5 py-3 font-mono text-xs tabular-nums">{s.cgpa?.toFixed(2) ?? '—'} / {s.active_backlogs} bl</td>
                      <td className="px-5 py-3 font-mono text-xs tabular-nums">{s.skill_count}</td>
                      <td className="px-5 py-3 font-mono text-xs tabular-nums">{s.application_count}</td>
                      <td className={`px-5 py-3 text-xs ${s.is_placed ? 'text-emerald-700 font-medium' : 'text-slate-500'}`}>
                        {s.is_placed ? 'Placed' : 'Seeking'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* POSTINGS & APPLICATIONS */}
      {activeSection === 'jobs' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">All Job &amp; Internship Postings ({jobs.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Company</th>
                  <th className="px-5 py-3">Compensation</th>
                  <th className="px-5 py-3">Deadline</th>
                  <th className="px-5 py-3">Apps</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jobs.map((j) => (
                  <tr key={j.job_id}>
                    <td className="px-5 py-3 font-medium text-slate-900">{j.title} <span className="text-xs font-normal text-slate-500">({j.job_type})</span></td>
                    <td className="px-5 py-3 text-xs text-slate-600">{j.company_name}</td>
                    <td className="px-5 py-3 font-mono text-xs tabular-nums">{formatCompensation(j.compensation, j.job_type)}</td>
                    <td className="px-5 py-3 font-mono text-xs tabular-nums">{formatDate(j.application_deadline)}</td>
                    <td className="px-5 py-3 font-mono text-xs tabular-nums">{j.application_count}</td>
                    <td className={`px-5 py-3 text-xs ${statusTextColor(j.status)}`}>{j.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSection === 'applications' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
            {['All', 'Applied', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Selected', 'Rejected', 'Withdrawn'].map((st) => (
              <button
                key={st}
                onClick={() => setAppStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  appStatusFilter === st ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-medium text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">ID</th>
                    <th className="px-5 py-3">Student</th>
                    <th className="px-5 py-3">Company · Role</th>
                    <th className="px-5 py-3">Applied</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredApps.map((a) => (
                    <tr key={a.application_id}>
                      <td className="px-5 py-3 font-mono text-xs text-slate-500">#{a.application_id}</td>
                      <td className="px-5 py-3 text-sm font-medium text-slate-900">{a.student_name} <span className="font-mono text-xs text-slate-500">({a.department_code})</span></td>
                      <td className="px-5 py-3 text-xs text-slate-700">{a.company_name} · {a.job_title}</td>
                      <td className="px-5 py-3 font-mono text-xs tabular-nums">{formatDate(a.applied_at)}</td>
                      <td className={`px-5 py-3 text-xs ${statusTextColor(a.status)}`}>{a.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PLACEMENTS & OFFERS */}
      {activeSection === 'placements' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Placement Offers Ledger ({offers.length})</h2>
              <div className="flex gap-2">
                <button onClick={() => exportReport('csv')} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium cursor-pointer">CSV</button>
                <button onClick={() => exportReport('xlsx')} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium cursor-pointer">Excel</button>
                <button onClick={() => exportReport('pdf')} className="rounded-lg bg-blue-800 px-3 py-1.5 text-xs font-medium text-white cursor-pointer">PDF</button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-medium text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Student</th>
                    <th className="px-5 py-3">Company · Role</th>
                    <th className="px-5 py-3">Amount</th>
                    <th className="px-5 py-3">Offer Date</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {offers.map((o) => (
                    <tr key={o.offer_id}>
                      <td className="px-5 py-3 font-medium text-slate-900">{o.student_name} <span className="font-mono text-xs text-slate-500">({o.department_code})</span></td>
                      <td className="px-5 py-3 text-xs text-slate-700">{o.company_name} · {o.job_title} ({o.job_type})</td>
                      <td className="px-5 py-3 font-mono text-xs tabular-nums">{formatInr(o.amount)}</td>
                      <td className="px-5 py-3 font-mono text-xs tabular-nums">{formatDate(o.offer_date)}</td>
                      <td className={`px-5 py-3 text-xs ${statusTextColor(o.status)}`}>{o.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">Interview Schedules ({interviews.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 font-medium text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-2.5">Candidate</th>
                    <th className="px-5 py-2.5">Company · Role</th>
                    <th className="px-5 py-2.5">Round</th>
                    <th className="px-5 py-2.5">Date</th>
                    <th className="px-5 py-2.5">Status / Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {interviews.slice(0, 20).map((i) => (
                    <tr key={i.schedule_id}>
                      <td className="px-5 py-2.5 font-medium text-slate-900">{i.student_name}</td>
                      <td className="px-5 py-2.5 text-slate-600">{i.company_name} · {i.job_title}</td>
                      <td className="px-5 py-2.5">{i.round_name}</td>
                      <td className="px-5 py-2.5 font-mono tabular-nums">{formatDateTime(i.scheduled_at)}</td>
                      <td className="px-5 py-2.5">
                        <span className={statusTextColor(i.status)}>{i.status}</span>
                        {i.result && <span className={`ml-1.5 ${statusTextColor(i.result.result)}`}>({i.result.result})</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS & LOGS */}
      {activeSection === 'logs' && (
        <div className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <form onSubmit={addDepartment} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Manage Departments ({departments.length})</h3>
              <div className="text-xs text-slate-500">{departments.map((d) => `${d.code} (${d.name})`).join(' · ')}</div>
              <div className="flex gap-2">
                <input required maxLength={10} value={deptCode} onChange={(e) => setDeptCode(e.target.value)} placeholder="Code (e.g. AI)" className="w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono uppercase" />
                <input required value={deptName} onChange={(e) => setDeptName(e.target.value)} placeholder="Department name" className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs" />
                <button type="submit" className="rounded-lg bg-blue-800 px-3 py-1.5 text-xs font-medium text-white cursor-pointer">Add</button>
              </div>
            </form>
            <form onSubmit={addRound} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Interview Rounds ({rounds.length})</h3>
              <div className="text-xs text-slate-500">{rounds.map((r) => `${r.sequence_no}. ${r.name}`).join(' · ')}</div>
              <div className="flex gap-2">
                <input required type="number" min={1} value={roundSeq} onChange={(e) => setRoundSeq(e.target.value)} className="w-20 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono" />
                <input required value={roundName} onChange={(e) => setRoundName(e.target.value)} placeholder="Round name" className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs" />
                <button type="submit" className="rounded-lg bg-blue-800 px-3 py-1.5 text-xs font-medium text-white cursor-pointer">Add</button>
              </div>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">Admin Activity Logs</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 font-medium text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-2.5">Time</th>
                    <th className="px-5 py-2.5">Admin</th>
                    <th className="px-5 py-2.5">Action</th>
                    <th className="px-5 py-2.5">Entity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((l) => (
                    <tr key={l.log_id}>
                      <td className="px-5 py-2.5 font-mono text-slate-500 tabular-nums">{formatDateTime(l.created_at)}</td>
                      <td className="px-5 py-2.5 font-mono">{l.admin_email}</td>
                      <td className="px-5 py-2.5 text-slate-900">{l.action}</td>
                      <td className="px-5 py-2.5 font-mono text-slate-600">{l.entity_type} #{l.entity_id ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
