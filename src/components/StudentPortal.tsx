import { Check, Download, ExternalLink, Search, Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiDownload, apiFetch } from '../api.ts';
import type {
  AcademicRecord,
  EnrichedInterview,
  EnrichedJob,
  EnrichedOffer,
  Skill,
  Student,
} from '../../shared/types.ts';
import { AnimatedNumber, RadialGauge } from './AnimatedNumber.tsx';
import { StudentSkillsDemandChart } from './Charts.tsx';
import { formatCompensation, formatDate, formatDateTime, formatInr, statusTextColor } from './Formatters.ts';
import { PipelineLogistics } from './PipelineLogistics.tsx';

interface AppRow {
  application_id: number;
  job_id: number;
  job_title: string;
  job_type: 'Job' | 'Internship';
  company_name: string;
  compensation: number;
  status: string;
  rejection_reason: string | null;
  applied_at: string;
  updated_at: string;
  history: Array<{ history_id: number; old_status: string | null; new_status: string; changed_at: string }>;
}

interface Props {
  activeSection: string;
  onNavigate: (section: string) => void;
  onNotifyRefresh: () => void;
}

export function StudentPortal({ activeSection, onNavigate, onNotifyRefresh }: Props) {
  const [jobs, setJobs] = useState<EnrichedJob[]>([]);
  const [apps, setApps] = useState<AppRow[]>([]);
  const [interviews, setInterviews] = useState<EnrichedInterview[]>([]);
  const [offers, setOffers] = useState<EnrichedOffer[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [student, setStudent] = useState<(Student & { email: string; department?: { code: string; name: string } }) | null>(null);
  const [records, setRecords] = useState<AcademicRecord[]>([]);
  const [mySkillIds, setMySkillIds] = useState<number[]>([]);

  const [typeFilter, setTypeFilter] = useState<'All' | 'Job' | 'Internship'>('All');
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedJob, setSelectedJob] = useState<EnrichedJob | null>(null);
  const [expandedApp, setExpandedApp] = useState<number | null>(null);

  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  // Profile form state
  const [phone, setPhone] = useState('');
  const [gradYear, setGradYear] = useState(2027);
  const [degCgpa, setDegCgpa] = useState('');
  const [degBacklogs, setDegBacklogs] = useState('0');
  const [degHistBacklogs, setDegHistBacklogs] = useState('0');
  const [degInst, setDegInst] = useState('Demo Engineering College');

  async function loadAll() {
    setLoading(true);
    try {
      const [lookups, prof, jobRes, appRes, intRes, offRes] = await Promise.all([
        apiFetch<{ skills: Skill[] }>('/api/lookups'),
        apiFetch<{ student: Student & { email: string; department?: { code: string; name: string } }; academic_records: AcademicRecord[]; skill_ids: number[] }>('/api/student/profile'),
        apiFetch<{ jobs: EnrichedJob[] }>('/api/jobs'),
        apiFetch<{ applications: AppRow[] }>('/api/applications'),
        apiFetch<{ interviews: EnrichedInterview[] }>('/api/interviews'),
        apiFetch<{ offers: EnrichedOffer[] }>('/api/offers'),
      ]);
      setSkills(lookups.skills);
      setStudent(prof.student);
      setRecords(prof.academic_records);
      setMySkillIds(prof.skill_ids);
      setPhone(prof.student.phone ?? '');
      setGradYear(prof.student.graduation_year);
      const deg = prof.academic_records.find((r) => r.level === 'DEGREE');
      setDegCgpa(deg?.cgpa != null ? String(deg.cgpa) : '');
      setDegBacklogs(String(deg?.active_backlogs ?? 0));
      setDegHistBacklogs(String(deg?.historical_backlogs ?? 0));
      setDegInst(deg?.institution ?? 'Demo Engineering College');
      setJobs(jobRes.jobs);
      setApps(appRes.applications);
      setInterviews(intRes.interviews);
      setOffers(offRes.offers);
    } catch (err) {
      setMessage({ kind: 'err', text: err instanceof Error ? err.message : 'Failed to load data.' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const filteredJobs = jobs.filter((j) => {
    if (typeFilter !== 'All' && j.job_type !== typeFilter) return false;
    if (eligibleOnly && !j.eligibility?.eligible) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        j.title.toLowerCase().includes(q) ||
        j.company_name.toLowerCase().includes(q) ||
        j.required_skill_names.some((s) => s.toLowerCase().includes(q))
      );
    }
    return true;
  });

  async function applyJob(jobId: number) {
    setMessage(null);
    try {
      await apiFetch('/api/applications', { method: 'POST', body: JSON.stringify({ job_id: jobId }) });
      setMessage({ kind: 'ok', text: 'Application submitted. Eligibility verified by backend and recorded in status history.' });
      setSelectedJob(null);
      await loadAll();
      onNotifyRefresh();
    } catch (err) {
      setMessage({ kind: 'err', text: err instanceof Error ? err.message : 'Could not apply.' });
    }
  }

  async function withdrawApp(appId: number) {
    setMessage(null);
    try {
      await apiFetch(`/api/applications/${appId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'Withdrawn' }),
      });
      setMessage({ kind: 'ok', text: 'Application withdrawn. Pending interviews (if any) were cancelled automatically.' });
      await loadAll();
      onNotifyRefresh();
    } catch (err) {
      setMessage({ kind: 'err', text: err instanceof Error ? err.message : 'Could not withdraw.' });
    }
  }

  async function respondOffer(offerId: number, decision: 'Accepted' | 'Rejected') {
    setMessage(null);
    try {
      await apiFetch(`/api/offers/${offerId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      setMessage({ kind: 'ok', text: `Offer marked as ${decision}.` });
      await loadAll();
    } catch (err) {
      setMessage({ kind: 'err', text: err instanceof Error ? err.message : 'Could not respond to offer.' });
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      await apiFetch('/api/student/profile', {
        method: 'PUT',
        body: JSON.stringify({ full_name: student?.full_name, phone, graduation_year: Number(gradYear) }),
      });
      await apiFetch('/api/student/academics', {
        method: 'PUT',
        body: JSON.stringify({
          level: 'DEGREE',
          institution: degInst,
          cgpa: Number(degCgpa),
          active_backlogs: Number(degBacklogs),
          historical_backlogs: Number(degHistBacklogs),
        }),
      });
      await apiFetch('/api/student/skills', {
        method: 'PUT',
        body: JSON.stringify({ skill_ids: mySkillIds }),
      });
      setMessage({ kind: 'ok', text: 'Profile, degree academics, and skills saved. Job eligibility updated.' });
      await loadAll();
    } catch (err) {
      setMessage({ kind: 'err', text: err instanceof Error ? err.message : 'Save failed.' });
    }
  }

  async function uploadResume(file: File | undefined) {
    if (!file) return;
    setMessage(null);
    const fd = new FormData();
    fd.append('resume', file);
    try {
      await apiFetch('/api/student/resume', { method: 'POST', body: fd });
      setMessage({ kind: 'ok', text: 'Resume uploaded and verified.' });
      await loadAll();
    } catch (err) {
      setMessage({ kind: 'err', text: err instanceof Error ? err.message : 'Upload failed.' });
    }
  }

  const eligibleCount = jobs.filter((j) => j.eligibility?.eligible).length;
  const deg = records.find((r) => r.level === 'DEGREE');

  return (
    <div className="space-y-6">
      {message && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
            message.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <span>{message.text}</span>
          <button onClick={() => setMessage(null)} className="ml-4 p-1 opacity-70 hover:opacity-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {loading && !student && <div className="text-sm text-slate-500">Loading student workspace...</div>}

      {/* OVERVIEW */}
      {activeSection === 'overview' && student && (
        <div className="space-y-6">
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white p-6 flex flex-wrap items-center justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="text-xl font-bold tracking-tight text-white">{student.full_name}</h2>
              <p className="mt-1.5 text-sm text-slate-300">
                <span className="font-mono text-white">{student.usn}</span>
                <span className="mx-2 text-slate-500">·</span>
                {student.department?.code} — {student.department?.name}
                <span className="mx-2 text-slate-500">·</span>
                Class of {student.graduation_year}
                <span className="mx-2 text-slate-500">·</span>
                CGPA <span className="font-mono font-semibold tabular-nums text-emerald-300">{deg?.cgpa?.toFixed(2) ?? '—'}</span>
                <span className="mx-2 text-slate-500">·</span>
                {deg?.active_backlogs ?? 0} active backlog(s)
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <button
                  onClick={() => onNavigate('jobs')}
                  className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-100 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  Browse opportunities
                </button>
                <button
                  onClick={() => onNavigate('profile')}
                  className="rounded-lg border border-white/25 px-4 py-2 text-xs font-medium text-white hover:bg-white/10 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  Update skills &amp; resume
                </button>
              </div>
            </div>
            <div className="bg-white/95 rounded-xl p-4 flex items-center gap-4 text-slate-900">
              <RadialGauge
                percentage={jobs.length ? Math.round((eligibleCount * 100) / jobs.length) : 0}
                size={96}
                strokeWidth={8}
                color="#059669"
                sublabel="Eligible"
              />
              <div className="text-xs space-y-1">
                <div className="font-semibold text-slate-900">Eligibility Readiness</div>
                <div className="text-slate-600 tabular-nums">
                  {eligibleCount} of {jobs.length} active roles
                </div>
                <div className="text-slate-500 tabular-nums">
                  {mySkillIds.length} technical skills saved
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">Eligible Open Roles</div>
              <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-emerald-700">
                <AnimatedNumber value={eligibleCount} />
              </div>
              <div className="mt-1 text-xs text-slate-500">of {jobs.length} active postings</div>
            </div>
            <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">Applications Submitted</div>
              <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900">
                <AnimatedNumber value={apps.length} />
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {apps.filter((a) => a.status === 'Shortlisted' || a.status === 'Interview Scheduled').length} shortlisted
              </div>
            </div>
            <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">Scheduled Interviews</div>
              <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-blue-800">
                <AnimatedNumber value={interviews.filter((i) => i.status === 'Scheduled').length} />
              </div>
              <div className="mt-1 text-xs text-slate-500">{interviews.length} total rounds logged</div>
            </div>
            <div className="kpi-card bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs font-medium text-slate-500">Placement Offers</div>
              <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900">
                <AnimatedNumber value={offers.length} />
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {offers.some((o) => o.status === 'Accepted')
                  ? 'Offer accepted'
                  : `${offers.filter((o) => o.status === 'Pending').length} pending response`}
              </div>
            </div>
          </div>

          <PipelineLogistics
            title="Your Recruitment Pipeline"
            subtitle="Live stage breakdown across all of your submitted applications"
            stages={[
              {
                label: 'Applied',
                count: apps.filter((a) => a.status === 'Applied').length,
                accent: 'text-blue-700',
                barColor: 'bg-blue-600',
                description: 'Submitted',
                onClick: () => onNavigate('applications'),
              },
              {
                label: 'Under Review',
                count: apps.filter((a) => a.status === 'Under Review').length,
                accent: 'text-sky-700',
                barColor: 'bg-sky-500',
                description: 'Screening',
                onClick: () => onNavigate('applications'),
              },
              {
                label: 'Shortlisted',
                count: apps.filter((a) => a.status === 'Shortlisted').length,
                accent: 'text-amber-700',
                barColor: 'bg-amber-500',
                description: 'Ready for rounds',
                onClick: () => onNavigate('applications'),
              },
              {
                label: 'Interviewing',
                count: apps.filter((a) => a.status === 'Interview Scheduled').length,
                accent: 'text-blue-900',
                barColor: 'bg-blue-900',
                description: 'Active rounds',
                onClick: () => onNavigate('interviews'),
              },
              {
                label: 'Selected',
                count: apps.filter((a) => a.status === 'Selected').length,
                accent: 'text-emerald-700',
                barColor: 'bg-emerald-600',
                description: 'Cleared rounds',
                onClick: () => onNavigate('applications'),
              },
              {
                label: 'Offers',
                count: offers.length,
                accent: 'text-emerald-800',
                barColor: 'bg-emerald-700',
                description: offers.some((o) => o.status === 'Accepted') ? 'Accepted' : 'Received',
                onClick: () => onNavigate('offers'),
              },
            ]}
          />

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Campus Skill Demand vs Your Profile</h3>
                <p className="text-xs text-slate-500">Emerald bars mark skills already in your profile; slate bars highlight skills requested by open roles.</p>
              </div>
              <button onClick={() => onNavigate('profile')} className="text-xs font-medium text-blue-700 hover:underline cursor-pointer">
                Edit skills
              </button>
            </div>
            <StudentSkillsDemandChart
              jobs={jobs}
              mySkillNames={new Set(skills.filter((s) => mySkillIds.includes(s.skill_id)).map((s) => s.name))}
            />
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">Recent Applications</h3>
              <button onClick={() => onNavigate('applications')} className="text-xs font-medium text-blue-700 hover:underline cursor-pointer">
                View all
              </button>
            </div>
            {apps.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">You have not applied to any opportunities yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-medium text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-6 py-3">Role</th>
                      <th className="px-6 py-3">Company</th>
                      <th className="px-6 py-3">Type</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3">Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {apps.slice(0, 5).map((a) => (
                      <tr key={a.application_id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-3 font-medium text-slate-900">{a.job_title}</td>
                        <td className="px-6 py-3 text-slate-600">{a.company_name}</td>
                        <td className="px-6 py-3 text-slate-600">{a.job_type}</td>
                        <td className={`px-6 py-3 ${statusTextColor(a.status)}`}>{a.status}</td>
                        <td className="px-6 py-3 font-mono text-xs text-slate-500 tabular-nums">{formatDate(a.updated_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* OPPORTUNITIES */}
      {activeSection === 'jobs' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, company, or skill..."
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['All', 'Job', 'Internship'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTypeFilter(t)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    typeFilter === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={eligibleOnly}
                onChange={(e) => setEligibleOnly(e.target.checked)}
                className="rounded border-slate-300 text-blue-700"
              />
              Eligible only ({eligibleCount})
            </label>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-medium text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Opportunity</th>
                    <th className="px-5 py-3">Compensation</th>
                    <th className="px-5 py-3">Criteria</th>
                    <th className="px-5 py-3">Deadline</th>
                    <th className="px-5 py-3">Eligibility</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredJobs.map((j) => {
                    const eligible = Boolean(j.eligibility?.eligible);
                    return (
                      <tr key={j.job_id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900">{j.title}</div>
                          <div className="mt-0.5 text-xs text-slate-500">
                            {j.company_name} · {j.job_type} · {j.location ?? 'Bengaluru'}
                          </div>
                          {j.required_skill_names.length > 0 && (
                            <div className="mt-0.5 text-xs text-slate-500">
                              Skills: {j.required_skill_names.join(', ')}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs tabular-nums text-slate-800">
                          {formatCompensation(j.compensation, j.job_type)}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">
                          <div>CGPA ≥ <span className="font-mono">{j.criteria?.min_cgpa.toFixed(1)}</span> · Backlogs ≤ <span className="font-mono">{j.criteria?.max_active_backlogs}</span></div>
                          <div className="text-slate-500">{j.eligible_department_codes.join(', ')} · {j.criteria?.graduation_year}</div>
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs tabular-nums text-slate-600">
                          {formatDate(j.application_deadline)}
                        </td>
                        <td className="px-5 py-3.5 text-xs">
                          {eligible ? (
                            <span className="text-emerald-700 font-medium">Eligible</span>
                          ) : (
                            <div>
                              <span className="text-red-700 font-medium">Not eligible</span>
                              <div className="text-slate-500 mt-0.5 max-w-[200px] truncate" title={j.eligibility?.reasons.join(' ')}>
                                {j.eligibility?.reasons[0]}
                              </div>
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          {j.my_application_id ? (
                            <span className={`text-xs ${statusTextColor(j.my_application_status || '')}`}>
                              {j.my_application_status}
                            </span>
                          ) : (
                            <button
                              onClick={() => setSelectedJob(j)}
                              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                            >
                              Check &amp; Apply
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredJobs.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-8 text-center text-sm text-slate-500">
                        No open opportunities match your filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* APPLICATIONS */}
      {activeSection === 'applications' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">My Applications</h2>
            <p className="text-xs text-slate-500">Full status history is maintained automatically by database triggers.</p>
          </div>
          {apps.length === 0 ? (
            <div className="p-8 text-sm text-slate-500">No applications submitted yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {apps.map((a) => {
                const canWithdraw = a.status !== 'Selected' && a.status !== 'Rejected' && a.status !== 'Withdrawn';
                const isOpen = expandedApp === a.application_id;
                return (
                  <div key={a.application_id} className="p-5">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="font-semibold text-slate-900">{a.job_title}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {a.company_name} · {a.job_type} · Applied {formatDate(a.applied_at)} ·{' '}
                          {formatCompensation(a.compensation, a.job_type)}
                        </div>
                        {a.rejection_reason && (
                          <div className="mt-1 text-xs text-red-700">Reason: {a.rejection_reason}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-4">
                        <span className={`text-sm ${statusTextColor(a.status)}`}>{a.status}</span>
                        <button
                          onClick={() => setExpandedApp(isOpen ? null : a.application_id)}
                          className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                        >
                          {isOpen ? 'Hide history' : 'History'}
                        </button>
                        {canWithdraw && (
                          <button
                            onClick={() => withdrawApp(a.application_id)}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-red-300 hover:text-red-700 cursor-pointer"
                          >
                            Withdraw
                          </button>
                        )}
                      </div>
                    </div>
                    {isOpen && (
                      <div className="mt-4 pt-4 border-t border-slate-100 space-y-2">
                        {a.history.map((h) => (
                          <div key={h.history_id} className="flex items-center justify-between text-xs text-slate-600">
                            <span>
                              {h.old_status ? `${h.old_status} → ` : 'Created: '}
                              <span className="font-medium text-slate-900">{h.new_status}</span>
                            </span>
                            <span className="font-mono text-slate-500 tabular-nums">{formatDateTime(h.changed_at)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* INTERVIEWS */}
      {activeSection === 'interviews' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Interview Schedules &amp; Results</h2>
            <p className="text-xs text-slate-500">Interviewer internal feedback is kept confidential; only results are displayed.</p>
          </div>
          {interviews.length === 0 ? (
            <div className="p-8 text-sm text-slate-500">No interview rounds scheduled for you yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-medium text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-3">Role &amp; Company</th>
                    <th className="px-6 py-3">Round</th>
                    <th className="px-6 py-3">Scheduled At</th>
                    <th className="px-6 py-3">Mode / Location</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {interviews.map((i) => (
                    <tr key={i.schedule_id}>
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-slate-900">{i.job_title}</div>
                        <div className="text-xs text-slate-500">{i.company_name}</div>
                      </td>
                      <td className="px-6 py-3.5 text-slate-700">{i.round_name}</td>
                      <td className="px-6 py-3.5 font-mono text-xs tabular-nums text-slate-600">
                        {formatDateTime(i.scheduled_at)}
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-700">
                        {i.mode === 'Online' && i.meeting_link ? (
                          <a
                            href={i.meeting_link}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                          >
                            Online link <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span>Offline · {i.venue}</span>
                        )}
                      </td>
                      <td className={`px-6 py-3.5 text-xs ${statusTextColor(i.status)}`}>{i.status}</td>
                      <td className={`px-6 py-3.5 text-xs ${statusTextColor(i.result?.result || '')}`}>
                        {i.result?.result ?? 'Pending'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* OFFERS */}
      {activeSection === 'offers' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Placement Offers</h2>
            <p className="text-xs text-slate-500">You may accept at most one offer in total (enforced by database trigger).</p>
          </div>
          {offers.length === 0 ? (
            <div className="p-8 text-sm text-slate-500">No placement offers received yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {offers.map((o) => (
                <div key={o.offer_id} className="p-6 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="font-semibold text-slate-900">{o.job_title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {o.company_name} · {o.job_type} · Offered {formatDate(o.offer_date)} · Respond by{' '}
                      <span className="font-mono">{formatDate(o.response_deadline)}</span>
                    </div>
                    <div className="mt-2 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                      {formatInr(o.amount)}
                      <span className="ml-1.5 font-sans text-xs font-normal text-slate-500">
                        {o.job_type === 'Job' ? 'Annual CTC' : 'Monthly Stipend'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-sm ${statusTextColor(o.status)}`}>{o.status}</span>
                    {o.status === 'Pending' && (
                      <>
                        <button
                          onClick={() => respondOffer(o.offer_id, 'Accepted')}
                          className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 cursor-pointer"
                        >
                          Accept offer
                        </button>
                        <button
                          onClick={() => respondOffer(o.offer_id, 'Rejected')}
                          className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-red-300 hover:text-red-700 cursor-pointer"
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PROFILE & SKILLS */}
      {activeSection === 'profile' && student && (
        <form onSubmit={saveProfile} className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h2 className="text-base font-semibold text-slate-900">Personal &amp; Degree Academic Details</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full name</label>
                <input
                  value={student.full_name}
                  onChange={(e) => setStudent({ ...student, full_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">USN (read-only)</label>
                <input disabled value={student.usn} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono text-slate-600" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Graduation year</label>
                <input type="number" value={gradYear} onChange={(e) => setGradYear(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Degree CGPA (0–10)</label>
                <input type="number" step="0.01" min={0} max={10} value={degCgpa} onChange={(e) => setDegCgpa(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Institution</label>
                <input value={degInst} onChange={(e) => setDegInst(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Active backlogs</label>
                <input type="number" min={0} value={degBacklogs} onChange={(e) => setDegBacklogs(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Historical backlogs</label>
                <input type="number" min={0} value={degHistBacklogs} onChange={(e) => setDegHistBacklogs(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Technical Skills ({mySkillIds.length} selected)</h2>
              <span className="text-xs text-slate-500">Used directly in automated eligibility verification</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {skills.map((k) => {
                const active = mySkillIds.includes(k.skill_id);
                return (
                  <button
                    key={k.skill_id}
                    type="button"
                    onClick={() =>
                      setMySkillIds((prev) =>
                        prev.includes(k.skill_id) ? prev.filter((id) => id !== k.skill_id) : [...prev, k.skill_id]
                      )
                    }
                    className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-700 bg-blue-700 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {k.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between bg-white border border-slate-200 rounded-xl p-6 flex-wrap gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Resume Upload</h2>
              <p className="text-xs text-slate-500">PDF, DOC, or DOCX up to 2 MB. Validated by file header bytes on the server.</p>
              {student.resume_path && (
                <button
                  type="button"
                  onClick={() => apiDownload(`/api/resumes/${student.student_id}`, student.resume_original_name || 'resume.pdf')}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download current resume ({student.resume_original_name || 'uploaded'})
                </button>
              )}
            </div>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload resume
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  className="hidden"
                  onChange={(e) => uploadResume(e.target.files?.[0])}
                />
              </label>
              <button
                type="submit"
                className="rounded-lg bg-blue-800 px-4 py-2 text-xs font-medium text-white hover:bg-blue-900 cursor-pointer"
              >
                Save profile &amp; skills
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ELIGIBILITY CHECK & APPLY MODAL */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-xl bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="flex items-start justify-between px-6 py-4 border-b border-slate-200">
              <div>
                <h3 className="text-base font-semibold text-slate-900">{selectedJob.title}</h3>
                <p className="text-xs text-slate-500">
                  {selectedJob.company_name} · {selectedJob.job_type} ·{' '}
                  {formatCompensation(selectedJob.compensation, selectedJob.job_type)}
                </p>
              </div>
              <button onClick={() => setSelectedJob(null)} className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              <p className="text-sm text-slate-700">{selectedJob.description}</p>

              <div className="border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-semibold text-slate-900">Automated Eligibility Breakdown</h4>
                  <span
                    className={`text-xs font-semibold ${
                      selectedJob.eligibility?.eligible ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {selectedJob.eligibility?.eligible ? 'All criteria met' : 'Not eligible'}
                  </span>
                </div>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {(selectedJob.eligibility?.checks ?? []).map((c) => (
                    <div key={c.rule} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="font-medium text-slate-900">{c.rule}</div>
                        <div className="text-slate-500">
                          Required: {c.expected} · Yours: {c.actual}
                        </div>
                      </div>
                      <span className={c.passed ? 'text-emerald-700 font-medium inline-flex items-center gap-1' : 'text-red-700 font-medium'}>
                        {c.passed && <Check className="w-3.5 h-3.5" />}
                        {c.passed ? 'Pass' : 'Fail'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50">
              <button
                onClick={() => setSelectedJob(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
              <button
                disabled={!selectedJob.eligibility?.eligible}
                onClick={() => applyJob(selectedJob.job_id)}
                className="rounded-lg bg-blue-800 px-4 py-2 text-xs font-medium text-white hover:bg-blue-900 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Submit application
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
